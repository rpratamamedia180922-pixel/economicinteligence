import { useEffect, useMemo, useState } from "react";
import {
  BookOpen,
  Brain,
  Calculator,
  Check,
  Copy,
  Database,
  Download,
  ExternalLink,
  FolderOpen,
  Pause,
  Pin,
  Play,
  RotateCcw,
  Save,
  Search,
  Shuffle,
  Trash2,
} from "lucide-react";
import { ChartContainer } from "../components/ChartContainer";
import { ExplorableIsLmAsAdSimulator } from "../components/ExplorableIsLmAsAdSimulator";
import { MultiScenarioRechartsPanel } from "../components/MultiScenarioRechartsPanel";
import { MundellFlemingModelSimulator } from "../components/MundellFlemingModelSimulator";
import { MoneyMultiplierSimulator } from "../components/MoneyMultiplierSimulator";
import { TaylorRuleSimulator } from "../components/TaylorRuleSimulator";
import { MonetaryTransmissionSimulator } from "../components/MonetaryTransmissionSimulator";
import { LafferTaxSimulator } from "../components/LafferTaxSimulator";
import { FiscalSpaceSimulator } from "../components/FiscalSpaceSimulator";
import { CapexTaxHolidaySimulator } from "../components/CapexTaxHolidaySimulator";
import { TaxAmnestySimulator } from "../components/TaxAmnestySimulator";
import { TaxExpenditureSimulator } from "../components/TaxExpenditureSimulator";
import { FiscalStabilizationSimulator } from "../components/FiscalStabilizationSimulator";
import { FiscalRuleComplianceSimulator } from "../components/FiscalRuleComplianceSimulator";
import { NewKeynesianDsgeSimulator } from "../components/NewKeynesianDsgeSimulator";
import { DsgeVsIsLmComparisonPanel } from "../components/DsgeVsIsLmComparisonPanel";
import { DsgeFormulaReferencePanel } from "../components/DsgeFormulaReferencePanel";
import { DsgeWalkthroughTour } from "../components/DsgeWalkthroughTour";
import { DsgeImpulseResponsePanel } from "../components/DsgeImpulseResponsePanel";
import { MarketEquilibriumSimulator } from "../components/MarketEquilibriumSimulator";
import { CostProductionSimulator } from "../components/CostProductionSimulator";
import { MonopolyPricingSimulator } from "../components/MonopolyPricingSimulator";
import { OligopolyGameTheorySimulator } from "../components/OligopolyGameTheorySimulator";
import { AntitrustCartelSimulator } from "../components/AntitrustCartelSimulator";
import { CitationKnowledgeGraphPanel } from "../components/CitationKnowledgeGraphPanel";
import { RealWorldBacktestingSimulator } from "../components/RealWorldBacktestingSimulator";
import { InternationalTradeSimulator } from "../components/InternationalTradeSimulator";
import { CommodityCycleSimulator } from "../components/CommodityCycleSimulator";
import { UrbanLandRentSimulator } from "../components/UrbanLandRentSimulator";
import { HousingMortgageSimulator } from "../components/HousingMortgageSimulator";
import { TransitCongestionSimulator } from "../components/TransitCongestionSimulator";
import { PlatformNetworkSimulator } from "../components/PlatformNetworkSimulator";
import { SupplyChainDownstreamSimulator } from "../components/SupplyChainDownstreamSimulator";
import { MaritimeLogisticsSimulator } from "../components/MaritimeLogisticsSimulator";
import { CreativeIpSimulator } from "../components/CreativeIpSimulator";
import { TourismEventsSimulator } from "../components/TourismEventsSimulator";
import { SolowGrowthSimulator } from "../components/SolowGrowthSimulator";
import { EconometricsSandboxPanel } from "../components/EconometricsSandboxPanel";
import { InequalityLorenzSimulator } from "../components/InequalityLorenzSimulator";
import { CarbonPolicySimulator } from "../components/CarbonPolicySimulator";
import { GreenEnergyCarbonSimulator } from "../components/GreenEnergyCarbonSimulator";
import { DemographicPensionSimulator } from "../components/DemographicPensionSimulator";
import { EnergySubsidySimulator } from "../components/EnergySubsidySimulator";
import { EducationAiSimulator } from "../components/EducationAiSimulator";
import { HealthPandemicSimulator } from "../components/HealthPandemicSimulator";
import { MicrofinanceMsmeSimulator } from "../components/MicrofinanceMsmeSimulator";
import { DisasterClimateSimulator } from "../components/DisasterClimateSimulator";
import { WaterSanitationSimulator } from "../components/WaterSanitationSimulator";
import { FiscalDebtSimulator } from "../components/FiscalDebtSimulator";
import { LaborPhillipsSimulator } from "../components/LaborPhillipsSimulator";
import { BankRunCreditSimulator } from "../components/BankRunCreditSimulator";
import { FoodInflationSimulator } from "../components/FoodInflationSimulator";
import { PoliticalFiscalSimulator } from "../components/PoliticalFiscalSimulator";
import { PaymentCbdcSimulator } from "../components/PaymentCbdcSimulator";
import { MinskyBubbleSimulator } from "../components/MinskyBubbleSimulator";
import { BehavioralEconomicsDrawer } from "../components/BehavioralEconomicsDrawer";
import { TheoryWalkthroughTour } from "../components/TheoryWalkthroughTour";
import {
  TheoryHubCategory,
  TheoryHubCategoryNav,
  loadSavedHubCategory,
  saveHubCategory,
  shouldShowHubSection,
} from "../components/TheoryHubCategoryNav";
import { KpiCard, SectionHeader } from "../components/UiPrimitives";
import {
  buildMultiScenarioRechartsData,
  evaluateEconomicFormula,
  getFormulaCalculatorSpec,
} from "../engines/economicFormulaCalculator";
import { computeTheoryChart } from "../engines/economicTheoryCharts";
import {
  ALL_ECONOMIC_THEORIES,
  TOTAL_THEORY_COUNT,
} from "../lib/economicTheoriesCatalog";
import {
  CHART_ARCHETYPE_LABELS,
  EconomicTheoryEntry,
  JEL_DOMAINS,
  TheoryChartArchetype,
} from "../lib/economicTheoriesTypes";
import { formatNumber } from "../lib/formatters";
import {
  TheoryScenarioRecord,
  clearTheoryScenarios,
  deleteTheoryScenario,
  listTheoryScenarios,
  saveTheoryScenario,
} from "../lib/localIndex";
import { useAppStore } from "../store/useAppStore";

const STORAGE_LEARNED_KEY = "ei_learned_theories_v1";
const PAGE_SIZE = 24;

function loadLearnedIds(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_LEARNED_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function EconomicTheoriesHubView() {
  const { indicators } = useAppStore();

  const [selectedTheoryId, setSelectedTheoryId] = useState<string>(
    ALL_ECONOMIC_THEORIES[0].id
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [domainFilter, setDomainFilter] = useState<string>("ALL");
  const [chartFilter, setChartFilter] = useState<TheoryChartArchetype | "ALL">("ALL");
  const [flagshipOnly, setFlagshipOnly] = useState<boolean>(false);
  const [page, setPage] = useState<number>(1);

  // Interactive simulation slider state
  const [params, setParams] = useState<{ p1: number; p2: number; p3: number }>(
    ALL_ECONOMIC_THEORIES[0].defaultParams
  );
  const [ghostParams, setGhostParams] = useState<{ p1: number; p2: number; p3: number } | null>(null);
  const [isAnimating, setIsAnimating] = useState<boolean>(false);
  const [animStep, setAnimStep] = useState<number>(0);

  // Learning progress & citation copy state
  const [learnedIds, setLearnedIds] = useState<string[]>(() => loadLearnedIds());
  const [copiedCitation, setCopiedCitation] = useState<string | null>(null);
  const [behavioralDrawerOpen, setBehavioralDrawerOpen] = useState<boolean>(false);
  const [activeHubCategory, setActiveHubCategory] = useState<TheoryHubCategory>(() =>
    loadSavedHubCategory()
  );

  const handleSelectHubCategory = (category: TheoryHubCategory) => {
    setActiveHubCategory(category);
    saveHubCategory(category);
  };

  const selectedTheory: EconomicTheoryEntry = useMemo(
    () =>
      ALL_ECONOMIC_THEORIES.find((t) => t.id === selectedTheoryId) ??
      ALL_ECONOMIC_THEORIES[0],
    [selectedTheoryId]
  );

  // Sync sliders when user selects a different theory
  const handleSelectTheory = (theory: EconomicTheoryEntry) => {
    setSelectedTheoryId(theory.id);
    setParams({ ...theory.defaultParams });
    setGhostParams(null);
    setIsAnimating(false);
    setAnimStep(0);
    if (!shouldShowHubSection(activeHubCategory, "catalog")) {
      handleSelectHubCategory("catalog");
    }
    window.requestAnimationFrame(() => {
      document
        .getElementById("theory-interactive-stage")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  };

  // Animated parameter sweep loop (respects reduced motion if active)
  useEffect(() => {
    if (!isAnimating) return;
    const timer = window.setInterval(() => {
      setAnimStep((prev) => {
        const next = prev + 1;
        const base = selectedTheory.defaultParams;
        const wave1 = Math.sin(next * 0.22) * 24;
        const wave2 = Math.cos(next * 0.16) * 14;
        setParams({
          p1: Math.max(10, Math.min(92, Math.round(base.p1 + wave1))),
          p2: Math.max(10, Math.min(92, Math.round(base.p2 + wave2))),
          p3: base.p3,
        });
        return next;
      });
    }, 260);
    return () => window.clearInterval(timer);
  }, [isAnimating, selectedTheory.defaultParams]);

  // Domain counts for filter buttons
  const domainCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const t of ALL_ECONOMIC_THEORIES) {
      counts.set(t.domainId, (counts.get(t.domainId) ?? 0) + 1);
    }
    return counts;
  }, []);

  // Fast client-side search & filter over all 2,000 theories
  const filteredTheories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const tokens = q ? q.split(/\s+/).filter(Boolean) : [];
    return ALL_ECONOMIC_THEORIES.filter((t) => {
      if (flagshipOnly && !t.isFlagship) return false;
      if (domainFilter !== "ALL" && t.domainId !== domainFilter) return false;
      if (chartFilter !== "ALL" && t.chartType !== chartFilter) return false;
      if (tokens.length === 0) return true;
      const hay = `${t.id} ${t.jelCode} ${t.titleId} ${t.titleEn} ${t.economist} ${t.domainLabel} ${t.summaryId} ${t.formula}`.toLowerCase();
      return tokens.every((tok) => hay.includes(tok));
    });
  }, [searchQuery, domainFilter, chartFilter, flagshipOnly]);

  const totalPages = Math.max(1, Math.ceil(filteredTheories.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredTheories.slice(start, start + PAGE_SIZE);
  }, [filteredTheories, safePage]);

  useEffect(() => {
    setPage(1);
  }, [searchQuery, domainFilter, chartFilter, flagshipOnly]);

  // Live macro indicator values from PostgreSQL / World Bank / ECB
  const liveBiRate = useMemo(
    () => indicators.find((i) => i.code === "IDN_BI_RATE")?.latestValue ?? null,
    [indicators]
  );
  const liveCpi = useMemo(
    () => indicators.find((i) => i.code === "IDN_CPI_YOY")?.latestValue ?? null,
    [indicators]
  );

  const matchedLiveIndicators = useMemo(() => {
    const codes = selectedTheory.relatedIndicatorCodes;
    return indicators.filter((ind) => codes.includes(ind.code)).slice(0, 4);
  }, [indicators, selectedTheory.relatedIndicatorCodes]);

  const calcSpec = useMemo(
    () => getFormulaCalculatorSpec(selectedTheory),
    [selectedTheory]
  );

  const [calcValues, setCalcValues] = useState<Record<string, number>>(() => {
    const initial: Record<string, number> = {};
    for (const v of getFormulaCalculatorSpec(ALL_ECONOMIC_THEORIES[0]).variables) {
      initial[v.key] = v.defaultValue;
    }
    return initial;
  });

  useEffect(() => {
    const nextVals: Record<string, number> = {};
    for (const v of calcSpec.variables) {
      nextVals[v.key] = v.defaultValue;
    }
    setCalcValues(nextVals);
  }, [calcSpec]);

  const calcResult = useMemo(
    () => evaluateEconomicFormula(calcSpec, calcValues),
    [calcSpec, calcValues]
  );

  // Local IndexedDB saved calculator scenarios
  const [savedScenarios, setSavedScenarios] = useState<TheoryScenarioRecord[]>([]);
  const [scenarioNameInput, setScenarioNameInput] = useState<string>("");
  const [scenarioScope, setScenarioScope] = useState<"current_model" | "all">("current_model");
  const [includeLiveInComparison, setIncludeLiveInComparison] = useState<boolean>(true);
  const [scenarioMsg, setScenarioMsg] = useState<string | null>(null);

  const refreshSavedScenarios = async () => {
    const all = await listTheoryScenarios();
    setSavedScenarios(all);
  };

  useEffect(() => {
    void refreshSavedScenarios();
  }, []);

  const specScenarios = useMemo(
    () => savedScenarios.filter((s) => s.specId === calcSpec.specId),
    [savedScenarios, calcSpec.specId]
  );

  const visibleScenarios = scenarioScope === "current_model" ? specScenarios : savedScenarios;

  const rechartsComparisonDataset = useMemo(() => {
    if (specScenarios.length === 0) return null;
    const parsed = specScenarios.map((sc) => {
      let variables: Record<string, number> = {};
      try {
        variables = JSON.parse(sc.variablesJson);
      } catch {
        variables = {};
      }
      return { scenarioName: sc.scenarioName, variables };
    });
    const livePayload = includeLiveInComparison
      ? { scenarioName: "Simulasi Aktif (Live)", variables: calcValues }
      : null;
    return buildMultiScenarioRechartsData(calcSpec, parsed, livePayload);
  }, [calcSpec, specScenarios, includeLiveInComparison, calcValues]);

  const handleSaveScenario = async () => {
    const label =
      scenarioNameInput.trim() ||
      `Skenario #${specScenarios.length + 1} (${selectedTheory.jelCode})`;
    await saveTheoryScenario({
      theoryId: selectedTheory.id,
      theoryTitle: selectedTheory.titleId,
      specId: calcSpec.specId,
      modelName: calcSpec.modelName,
      scenarioName: label,
      variablesJson: JSON.stringify(calcValues),
      primaryLabel: calcResult.primaryResult.label,
      primaryValue: calcResult.primaryResult.value,
      derivedMetricsJson: JSON.stringify(calcResult.derivedMetrics),
      createdAt: new Date().toISOString(),
    });
    setScenarioNameInput("");
    setScenarioMsg(`Skenario "${label}" tersimpan ke database lokal IndexedDB.`);
    window.setTimeout(() => setScenarioMsg(null), 3200);
    await refreshSavedScenarios();
  };

  const handleLoadScenario = (sc: TheoryScenarioRecord) => {
    const matchedTheory = ALL_ECONOMIC_THEORIES.find((t) => t.id === sc.theoryId);
    if (matchedTheory && matchedTheory.id !== selectedTheory.id) {
      setSelectedTheoryId(matchedTheory.id);
      setParams({ ...matchedTheory.defaultParams });
    }
    try {
      const vars = JSON.parse(sc.variablesJson) as Record<string, number>;
      window.setTimeout(() => {
        setCalcValues(vars);
      }, 0);
    } catch {
      // ignore malformed JSON
    }
    setScenarioMsg(`Skenario "${sc.scenarioName}" dimuat ke kalkulator.`);
    window.setTimeout(() => setScenarioMsg(null), 2600);
  };

  const handleDeleteScenario = async (id?: number) => {
    if (id === undefined) return;
    await deleteTheoryScenario(id);
    await refreshSavedScenarios();
  };

  const handleClearScenarios = async () => {
    await clearTheoryScenarios(scenarioScope === "current_model" ? calcSpec.specId : undefined);
    setScenarioMsg("Daftar skenario tersimpan telah dibersihkan.");
    window.setTimeout(() => setScenarioMsg(null), 2600);
    await refreshSavedScenarios();
  };

  const handleExportScenariosCsv = () => {
    const lines = [
      "Scenario_Name,Theory_ID,Theory_Title,Model,Primary_Label,Primary_Result,Variables_JSON,Created_At",
      ...visibleScenarios.map((s) =>
        [
          `"${s.scenarioName.replace(/"/g, '""')}"`,
          s.theoryId,
          `"${s.theoryTitle.replace(/"/g, '""')}"`,
          `"${s.modelName.replace(/"/g, '""')}"`,
          `"${s.primaryLabel.replace(/"/g, '""')}"`,
          `"${s.primaryValue.replace(/"/g, '""')}"`,
          `"${s.variablesJson.replace(/"/g, '""')}"`,
          s.createdAt,
        ].join(",")
      ),
    ];
    const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `perbandingan_skenario_ekonomi_${visibleScenarios.length}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleApplyLiveDataToCalculator = () => {
    setCalcValues((prev) => {
      const updated = { ...prev };
      for (const v of calcSpec.variables) {
        if (!v.liveIndicatorCode) continue;
        const match = indicators.find((i) => i.code === v.liveIndicatorCode);
        if (match && match.latestValue !== null && Number.isFinite(match.latestValue)) {
          updated[v.key] = Number(match.latestValue.toFixed(2));
        }
      }
      return updated;
    });
  };

  const handleResetCalculator = () => {
    const resetVals: Record<string, number> = {};
    for (const v of calcSpec.variables) {
      resetVals[v.key] = v.defaultValue;
    }
    setCalcValues(resetVals);
  };

  const chartOutput = useMemo(
    () =>
      computeTheoryChart(
        selectedTheory.chartType,
        params.p1,
        params.p2,
        params.p3,
        liveBiRate,
        liveCpi,
        ghostParams
      ),
    [selectedTheory.chartType, params, liveBiRate, liveCpi, ghostParams]
  );

  const toggleLearned = (id: string) => {
    setLearnedIds((prev) => {
      const next = prev.includes(id)
        ? prev.filter((item) => item !== id)
        : [...prev, id];
      if (typeof window !== "undefined") {
        window.localStorage.setItem(STORAGE_LEARNED_KEY, JSON.stringify(next));
      }
      return next;
    });
  };

  const handleCopyCitation = (text: string) => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      void navigator.clipboard.writeText(text);
    }
    setCopiedCitation(text);
    window.setTimeout(() => setCopiedCitation(null), 2200);
  };

  const handleRandomTheory = () => {
    const pool = filteredTheories.length > 0 ? filteredTheories : ALL_ECONOMIC_THEORIES;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    if (pick) handleSelectTheory(pick);
  };

  const handleExportCsv = () => {
    const rows = [
      "ID,JEL_Code,Domain,Title_ID,Title_EN,Economist,Year,Formula,Chart_Engine,Primary_Citation,Data_Source",
      ...filteredTheories.map((t) => {
        const ref = t.references[0];
        return [
          t.id,
          t.jelCode,
          `"${t.domainLabel}"`,
          `"${t.titleId.replace(/"/g, '""')}"`,
          `"${t.titleEn.replace(/"/g, '""')}"`,
          `"${t.economist.replace(/"/g, '""')}"`,
          t.year,
          `"${t.formula.replace(/"/g, '""')}"`,
          t.chartType,
          `"${(ref?.citation ?? "").replace(/"/g, '""')}"`,
          `"${(ref?.dataSourceLabel ?? "").replace(/"/g, '""')}"`,
        ].join(",");
      }),
    ];
    const blob = new Blob(["\uFEFF" + rows.join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `katalog_teori_ekonomi_${filteredTheories.length}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const isLearned = learnedIds.includes(selectedTheory.id);

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Hub Modul Pembelajaran — 2.000 Teori Ekonomi Interaktif"
        subtitle="Ensiklopedia interaktif klasifikasi JEL dengan 12 mesin simulasi grafik animasi, jembatan data empiris World Bank/IMF/BI, dan referensi akademik terverifikasi"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono-tabular text-xs font-semibold text-[#59554E] whitespace-nowrap">
              Progres Belajar: {learnedIds.length} / {TOTAL_THEORY_COUNT.toLocaleString("id-ID")}
            </span>
            <button
              type="button"
              onClick={handleRandomTheory}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#D6D1C7] bg-white px-3 py-1.5 text-xs font-semibold text-[#121212] transition-colors hover:border-[#006BA2] hover:text-[#006BA2] whitespace-nowrap shrink-0"
            >
              <Shuffle className="h-3.5 w-3.5" aria-hidden="true" />
              Eksplorasi Acak
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#D6D1C7] bg-white px-3 py-1.5 text-xs font-semibold text-[#121212] transition-colors hover:border-[#146C43] hover:text-[#146C43] whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Unduh CSV ({filteredTheories.length})
            </button>
          </div>
        }
      />

      <TheoryHubCategoryNav
        activeCategory={activeHubCategory}
        onSelectCategory={handleSelectHubCategory}
        onOpenBehavioralLab={() => setBehavioralDrawerOpen(true)}
      />

      {/* TWO-ZONE EDUCATIONAL SANDBOX: Interactive Stage + Control & Reference Deck */}
      {shouldShowHubSection(activeHubCategory, "catalog") && (
      <section
        id="theory-interactive-stage"
        className="scroll-mt-28 grid grid-cols-1 gap-5 lg:grid-cols-12 items-start"
      >
        {/* LEFT ZONE (Interactive Visual Stage) */}
        <div className="space-y-4 lg:col-span-7">
          <div className="glass-bento p-5">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E6E2DA] pb-3.5">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#59554E]">
                  <span className="font-mono-tabular font-semibold text-[#E3120B]">
                    {selectedTheory.id}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-tabular font-medium">
                    JEL {selectedTheory.jelCode}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{selectedTheory.domainLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-tabular">{selectedTheory.year}</span>
                </div>
                <h2 className="mt-1 font-serif text-xl font-bold leading-snug text-[#121212]">
                  {selectedTheory.titleId}
                </h2>
                <div className="mt-0.5 text-xs text-[#59554E]">
                  {selectedTheory.titleEn} —{" "}
                  <strong className="font-semibold text-[#121212]">
                    {selectedTheory.economist}
                  </strong>
                </div>
              </div>

              <button
                type="button"
                onClick={() => toggleLearned(selectedTheory.id)}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  isLearned
                    ? "bg-[#146C43] text-white"
                    : "border border-[#D6D1C7] bg-white text-[#121212] hover:border-[#146C43] hover:text-[#146C43]"
                }`}
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                {isLearned ? "Sudah Dipelajari" : "Tandai Dipelajari"}
              </button>
            </div>

            <p className="mt-3 text-sm leading-relaxed text-[#2C2A27]">
              {selectedTheory.summaryId}
            </p>

            {/* Formal Mathematical Equation Container (Clean Hairline Border, No Left Thick Stripe) */}
            <div className="mt-3.5 rounded-lg border border-[#D6D1C7] bg-[#F7F5F0] px-4 py-2.5">
              <div className="text-[11px] font-medium text-[#59554E]">
                Persamaan &amp; Kondisi Formal ({CHART_ARCHETYPE_LABELS[selectedTheory.chartType]})
              </div>
              <div className="mt-1 font-mono-tabular text-sm font-semibold text-[#121212] break-words">
                {selectedTheory.formula}
              </div>
            </div>
          </div>

          {/* Guided Experiment Presets Strip (Explorable Explanations Style) */}
          <div className="glass-bento px-4 py-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#59554E] whitespace-nowrap">
              Eksperimen Model Cepat:
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {chartOutput.presets.map((preset) => {
                const isActive =
                  params.p1 === preset.p1 &&
                  params.p2 === preset.p2 &&
                  params.p3 === preset.p3;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    title={preset.description}
                    onClick={() => {
                      setIsAnimating(false);
                      if (!ghostParams) {
                        setGhostParams({ ...params });
                      }
                      setParams({ p1: preset.p1, p2: preset.p2, p3: preset.p3 });
                    }}
                    className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      isActive
                        ? "btn-red-gradient"
                        : "border border-[#D6D1C7] bg-white text-[#121212] hover:border-[#E3120B] hover:text-[#E3120B]"
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Animated Interactive Chart Stage */}
          <ChartContainer
            title={`Simulasi Visual Interaktif — ${selectedTheory.titleId}`}
            subtitle="Geser slider, kunci kurva hantu baseline, atau jalankan eksperimen cepat untuk melihat pergeseran kurva & area surplus secara langsung"
            option={chartOutput.option}
            height={340}
            rightSlot={
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setBehavioralDrawerOpen(true)}
                  title="Buka Lab Ekonomi Perilaku & Bias Kognitif untuk teori aktif ini"
                  className="inline-flex items-center gap-1 rounded-md border border-[#D6D1C7] bg-white px-2.5 py-1 text-xs font-semibold text-[#121212] transition-colors hover:border-[#E3120B] hover:text-[#E3120B] whitespace-nowrap shrink-0"
                >
                  <Brain className="h-3 w-3" aria-hidden="true" />
                  Uji Bias Perilaku
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setGhostParams((prev) => (prev ? null : { ...params }))
                  }
                  title="Kunci posisi kurva saat ini sebagai garis hantu (sebelum vs sesudah)"
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    ghostParams
                      ? "bg-[#006BA2] text-white"
                      : "border border-[#D6D1C7] bg-white text-[#3F3D39] hover:border-[#006BA2] hover:text-[#006BA2]"
                  }`}
                >
                  <Pin className="h-3 w-3" aria-hidden="true" />
                  {ghostParams ? "Hapus Kurva Hantu" : "Kunci Kurva Hantu"}
                </button>
                <button
                  type="button"
                  onClick={() => setIsAnimating((v) => !v)}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    isAnimating
                      ? "bg-[#121212] text-white"
                      : "btn-red-gradient"
                  }`}
                >
                  {isAnimating ? (
                    <>
                      <Pause className="h-3 w-3" aria-hidden="true" />
                      Jeda Animasi
                    </>
                  ) : (
                    <>
                      <Play className="h-3 w-3" aria-hidden="true" />
                      Putar Animasi
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsAnimating(false);
                    setGhostParams(null);
                    setParams({ ...selectedTheory.defaultParams });
                  }}
                  title="Reset parameter ke baseline"
                  aria-label="Reset parameter"
                  className="rounded-md border border-[#D6D1C7] bg-white px-2 py-1 text-xs font-medium text-[#59554E] hover:border-[#E3120B] hover:text-[#E3120B]"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            }
          />

          {/* Live Explorable Explanation Narrative Callout */}
          <div className="rounded-lg border border-[#D6D1C7] bg-white px-4 py-3.5 space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-[#59554E]">
                Penjelasan Eksploratif Langsung
              </span>
              <span
                className={`font-mono-tabular text-[11px] font-bold ${
                  chartOutput.explanation.regimeTone === "positive"
                    ? "text-[#146C43]"
                    : chartOutput.explanation.regimeTone === "negative"
                    ? "text-[#B91C1C]"
                    : "text-[#006BA2]"
                }`}
              >
                {chartOutput.explanation.regimeTag}
              </span>
            </div>
            <div className="font-serif text-sm font-bold text-[#121212]">
              {chartOutput.explanation.headline}
            </div>
            <p className="text-xs leading-relaxed text-[#3F3D39]">
              {chartOutput.explanation.causalNarrative}
            </p>
          </div>

          {/* Live Equilibrium KPIs */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {chartOutput.kpis.map((kpi) => (
              <KpiCard
                key={kpi.label}
                title={kpi.label}
                value={kpi.value}
                deltaText={kpi.note}
                deltaTone={kpi.tone}
              />
            ))}
          </div>
        </div>

        {/* RIGHT ZONE (Control Sliders, Live Data Bridge, Academic References) */}
        <div className="space-y-4 lg:col-span-5">
          {/* Interactive Parameter Controls */}
          <div className="glass-bento p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#E6E2DA] pb-2.5">
              <h3 className="font-serif text-base font-bold text-[#121212]">
                Kendali Parameter Simulasi
              </h3>
              <span className="font-mono-tabular text-xs text-[#59554E]">
                {isAnimating ? `Animasi Langkah ${animStep}` : "Mode Manual"}
              </span>
            </div>

            {chartOutput.sliders.map((slider) => {
              const val = params[slider.key];
              return (
                <div key={slider.key} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <label
                      htmlFor={`theory-slider-${slider.key}`}
                      className="font-medium text-[#121212]"
                    >
                      {slider.label}
                    </label>
                    <span className="font-mono-tabular font-bold text-[#E3120B]">
                      {val} {slider.unit}
                    </span>
                  </div>
                  <input
                    id={`theory-slider-${slider.key}`}
                    type="range"
                    min={10}
                    max={92}
                    value={val}
                    onChange={(e) => {
                      setIsAnimating(false);
                      setParams((prev) => ({
                        ...prev,
                        [slider.key]: Number(e.target.value),
                      }));
                    }}
                    className="w-full accent-[#E3120B] cursor-pointer"
                  />
                </div>
              );
            })}
          </div>

          {/* Live Empirical Data Bridge from App PostgreSQL/World Bank/ECB */}
          <div className="glass-bento p-5 space-y-3">
            <h3 className="font-serif text-base font-bold text-[#121212]">
              Data Empiris Terkait di Platform
            </h3>
            <p className="text-xs text-[#59554E]">
              Observasi aktual dari World Bank, ECB Frankfurter, &amp; Bank Indonesia yang terhubung dengan teori ini:
            </p>
            {matchedLiveIndicators.length === 0 ? (
              <div className="text-xs text-[#59554E]">
                Data indikator makroekonomi tersedia di Pusat Data Ekonomi.
              </div>
            ) : (
              <div className="divide-y divide-[#EDE9E0]">
                {matchedLiveIndicators.map((ind) => (
                  <div
                    key={ind.code}
                    className="flex items-center justify-between gap-2 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-semibold text-[#121212]">
                        {ind.name}
                      </div>
                      <div className="font-mono-tabular text-[11px] text-[#59554E]">
                        {ind.code} · {ind.sourceCode} · {ind.latestDate ?? "—"}
                      </div>
                    </div>
                    <div className="font-mono-tabular shrink-0 text-right font-bold text-[#006BA2]">
                      {formatNumber(ind.latestValue, ind.unit === "IDR/USD" ? 0 : 2)}{" "}
                      <span className="text-[11px] font-normal text-[#59554E]">
                        {ind.unit}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Academic Literature & Multi-Source References */}
          <div className="glass-bento p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-[#E6E2DA] pb-2">
              <h3 className="font-serif text-base font-bold text-[#121212]">
                Referensi Ilmiah &amp; Sumber Data
              </h3>
              <BookOpen className="h-4 w-4 text-[#E3120B]" aria-hidden="true" />
            </div>
            <div className="space-y-3">
              {selectedTheory.references.map((ref, idx) => (
                <div
                  key={`${ref.citation}-${idx}`}
                  className="rounded-lg border border-[#E6E2DA] bg-[#FAF8F4] p-3 text-xs space-y-2"
                >
                  <div className="font-medium leading-relaxed text-[#121212]">
                    {ref.citation}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#59554E]">
                    <span>{ref.journalOrPublisher}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">{ref.year}</span>
                    <span aria-hidden="true">·</span>
                    <span>Dataset: {ref.dataSourceLabel}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <a
                      href={ref.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded border border-[#D6D1C7] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#006BA2] hover:border-[#006BA2] whitespace-nowrap"
                    >
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      Buka Literatur
                    </a>
                    <a
                      href={ref.dataSourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded border border-[#D6D1C7] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#146C43] hover:border-[#146C43] whitespace-nowrap"
                    >
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      Sumber Data
                    </a>
                    <button
                      type="button"
                      onClick={() => handleCopyCitation(`${ref.citation} (${ref.journalOrPublisher}, ${ref.year})`)}
                      className="inline-flex items-center gap-1 rounded border border-[#D6D1C7] bg-white px-2.5 py-1 text-[11px] font-medium text-[#3F3D39] hover:border-[#121212] whitespace-nowrap"
                    >
                      <Copy className="h-3 w-3" aria-hidden="true" />
                      {copiedCitation?.startsWith(ref.citation) ? "Tersalin" : "Salin Sitasi"}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
      )}

      {/* MONETARY ECONOMICS GROUP */}
      {shouldShowHubSection(activeHubCategory, "monetary") && (
        <div className="scroll-mt-28">
          <MoneyMultiplierSimulator />
        </div>
      )}

      {shouldShowHubSection(activeHubCategory, "monetary") && (
        <div className="scroll-mt-28">
          <TaylorRuleSimulator />
        </div>
      )}

      {shouldShowHubSection(activeHubCategory, "monetary") && (
        <div className="scroll-mt-28">
          <MonetaryTransmissionSimulator />
        </div>
      )}

      {shouldShowHubSection(activeHubCategory, "monetary") && (
        <div id="hub-mod-mundell" className="scroll-mt-28">
          <MundellFlemingModelSimulator />
        </div>
      )}

      {/* FISCAL ECONOMICS GROUP */}
      {shouldShowHubSection(activeHubCategory, "fiscal") && (
        <div className="scroll-mt-28">
          <LafferTaxSimulator />
        </div>
      )}

      {shouldShowHubSection(activeHubCategory, "fiscal") && (
        <div className="scroll-mt-28">
          <FiscalSpaceSimulator />
        </div>
      )}

      {shouldShowHubSection(activeHubCategory, "fiscal") && (
        <div className="scroll-mt-28">
          <CapexTaxHolidaySimulator />
        </div>
      )}

      {shouldShowHubSection(activeHubCategory, "fiscal") && (
        <div className="scroll-mt-28">
          <TaxAmnestySimulator />
        </div>
      )}

      {shouldShowHubSection(activeHubCategory, "fiscal") && (
        <div className="scroll-mt-28">
          <TaxExpenditureSimulator />
        </div>
      )}

      {shouldShowHubSection(activeHubCategory, "fiscal") && (
        <div className="scroll-mt-28">
          <FiscalStabilizationSimulator />
        </div>
      )}

      {shouldShowHubSection(activeHubCategory, "fiscal") && (
        <div className="scroll-mt-28">
          <FiscalRuleComplianceSimulator />
        </div>
      )}

      {/* MACRO & POLICY GROUP */}
      {shouldShowHubSection(activeHubCategory, "macro") && (
        <div id="hub-mod-islm" className="scroll-mt-28">
          <ExplorableIsLmAsAdSimulator />
        </div>
      )}

      {/* DSGE & DYNAMIC GROUP */}
      {shouldShowHubSection(activeHubCategory, "dsge") && (
        <div id="hub-mod-dsge-sim" className="scroll-mt-28">
          <NewKeynesianDsgeSimulator />
        </div>
      )}

      {shouldShowHubSection(activeHubCategory, "dsge") && (
        <div id="hub-mod-dsge-cmp" className="scroll-mt-28">
          <DsgeVsIsLmComparisonPanel />
        </div>
      )}

      {shouldShowHubSection(activeHubCategory, "dsge") && (
        <div id="hub-mod-dsge-ref" className="scroll-mt-28">
          <DsgeFormulaReferencePanel />
        </div>
      )}

      {shouldShowHubSection(activeHubCategory, "dsge") && (
        <div id="hub-mod-dsge-tour" className="scroll-mt-28">
          <DsgeWalkthroughTour />
        </div>
      )}

      {shouldShowHubSection(activeHubCategory, "dsge") && (
        <div id="hub-mod-dsge-irf" className="scroll-mt-28">
          <DsgeImpulseResponsePanel />
        </div>
      )}

      {shouldShowHubSection(activeHubCategory, "dsge") && (
        <div className="scroll-mt-28">
          <MinskyBubbleSimulator />
        </div>
      )}

      {/* MICROECONOMICS GROUP */}
      {shouldShowHubSection(activeHubCategory, "micro") && (
        <div className="scroll-mt-28">
          <MarketEquilibriumSimulator />
        </div>
      )}

      {shouldShowHubSection(activeHubCategory, "micro") && (
        <div className="scroll-mt-28">
          <CostProductionSimulator />
        </div>
      )}

      {shouldShowHubSection(activeHubCategory, "micro") && (
        <div className="scroll-mt-28">
          <MonopolyPricingSimulator />
        </div>
      )}

      {shouldShowHubSection(activeHubCategory, "micro") && (
        <div id="hub-mod-oligopoly" className="scroll-mt-28">
          <OligopolyGameTheorySimulator />
        </div>
      )}

      {/* MARKETS & GLOBAL GROUP */}

      {shouldShowHubSection(activeHubCategory, "markets") && (
        <div className="scroll-mt-28">
          <AntitrustCartelSimulator />
        </div>
      )}

      {shouldShowHubSection(activeHubCategory, "markets") && (
        <div id="hub-mod-citation" className="scroll-mt-28">
          <CitationKnowledgeGraphPanel
            onJumpToCatalogTheory={(keyword) => {
              const lower = keyword.toLowerCase();
              const match = ALL_ECONOMIC_THEORIES.find(
                (t) =>
                  t.titleId.toLowerCase().includes(lower) ||
                  t.titleEn.toLowerCase().includes(lower) ||
                  t.economist.toLowerCase().includes(lower)
              );
              if (match) {
                handleSelectTheory(match);
              } else {
                setSearchQuery(keyword);
                if (!shouldShowHubSection(activeHubCategory, "catalog")) {
                  handleSelectHubCategory("catalog");
                }
                window.requestAnimationFrame(() => {
                  document
                    .getElementById("hub-mod-encyclopedia")
                    ?.scrollIntoView({ behavior: "smooth", block: "start" });
                });
              }
            }}
          />
        </div>
      )}

      {shouldShowHubSection(activeHubCategory, "macro") && (
        <div id="hub-mod-backtest" className="scroll-mt-28">
          <RealWorldBacktestingSimulator />
        </div>
      )}

      {shouldShowHubSection(activeHubCategory, "markets") && (
        <div className="scroll-mt-28">
          <InternationalTradeSimulator />
        </div>
      )}

      {shouldShowHubSection(activeHubCategory, "markets") && (
        <div className="scroll-mt-28">
          <CommodityCycleSimulator />
        </div>
      )}

      {shouldShowHubSection(activeHubCategory, "micro") && (
        <div className="scroll-mt-28">
          <UrbanLandRentSimulator />
        </div>
      )}

      {shouldShowHubSection(activeHubCategory, "markets") && (
        <div className="scroll-mt-28">
          <HousingMortgageSimulator />
        </div>
      )}

      {shouldShowHubSection(activeHubCategory, "markets") && (
        <div className="scroll-mt-28">
          <TransitCongestionSimulator />
        </div>
      )}

      {shouldShowHubSection(activeHubCategory, "micro") && (
        <div className="scroll-mt-28">
          <PlatformNetworkSimulator />
        </div>
      )}

      {shouldShowHubSection(activeHubCategory, "markets") && (
        <div className="scroll-mt-28">
          <SupplyChainDownstreamSimulator />
        </div>
      )}

      {shouldShowHubSection(activeHubCategory, "markets") && (
        <div className="scroll-mt-28">
          <MaritimeLogisticsSimulator />
        </div>
      )}

      {shouldShowHubSection(activeHubCategory, "markets") && (
        <div className="scroll-mt-28">
          <CreativeIpSimulator />
        </div>
      )}

      {shouldShowHubSection(activeHubCategory, "markets") && (
        <div className="scroll-mt-28">
          <TourismEventsSimulator />
        </div>
      )}

      {shouldShowHubSection(activeHubCategory, "growth") && (
        <div className="scroll-mt-28">
          <SolowGrowthSimulator />
        </div>
      )}

      {shouldShowHubSection(activeHubCategory, "growth") && (
        <div className="scroll-mt-28">
          <EconometricsSandboxPanel />
        </div>
      )}

      {shouldShowHubSection(activeHubCategory, "growth") && (
        <div className="scroll-mt-28">
          <InequalityLorenzSimulator />
        </div>
      )}

      {shouldShowHubSection(activeHubCategory, "growth") && (
        <div className="scroll-mt-28">
          <CarbonPolicySimulator />
        </div>
      )}

      {shouldShowHubSection(activeHubCategory, "growth") && (
        <div className="scroll-mt-28">
          <GreenEnergyCarbonSimulator />
        </div>
      )}

      {shouldShowHubSection(activeHubCategory, "growth") && (
        <div className="scroll-mt-28">
          <DemographicPensionSimulator />
        </div>
      )}

      {shouldShowHubSection(activeHubCategory, "growth") && (
        <div className="scroll-mt-28">
          <EnergySubsidySimulator />
        </div>
      )}

      {shouldShowHubSection(activeHubCategory, "growth") && (
        <div className="scroll-mt-28">
          <EducationAiSimulator />
        </div>
      )}

      {shouldShowHubSection(activeHubCategory, "growth") && (
        <div className="scroll-mt-28">
          <HealthPandemicSimulator />
        </div>
      )}

      {shouldShowHubSection(activeHubCategory, "growth") && (
        <div className="scroll-mt-28">
          <MicrofinanceMsmeSimulator />
        </div>
      )}

      {shouldShowHubSection(activeHubCategory, "growth") && (
        <div className="scroll-mt-28">
          <DisasterClimateSimulator />
        </div>
      )}

      {shouldShowHubSection(activeHubCategory, "growth") && (
        <div className="scroll-mt-28">
          <WaterSanitationSimulator />
        </div>
      )}

      {shouldShowHubSection(activeHubCategory, "fiscal") && (
        <div className="scroll-mt-28">
          <FiscalDebtSimulator />
        </div>
      )}

      {shouldShowHubSection(activeHubCategory, "macro") && (
        <div className="scroll-mt-28">
          <LaborPhillipsSimulator />
        </div>
      )}

      {shouldShowHubSection(activeHubCategory, "monetary") && (
        <div className="scroll-mt-28">
          <BankRunCreditSimulator />
        </div>
      )}

      {shouldShowHubSection(activeHubCategory, "macro") && (
        <div className="scroll-mt-28">
          <FoodInflationSimulator />
        </div>
      )}

      {shouldShowHubSection(activeHubCategory, "fiscal") && (
        <div className="scroll-mt-28">
          <PoliticalFiscalSimulator />
        </div>
      )}

      {shouldShowHubSection(activeHubCategory, "macro") && (
        <div className="scroll-mt-28">
          <PaymentCbdcSimulator />
        </div>
      )}

      {/* CATALOG & CORE: WALKTHROUGH, CALCULATOR, SCENARIOS, ENCYCLOPEDIA */}
      {shouldShowHubSection(activeHubCategory, "catalog") && (
        <>
          {/* STEP-BY-STEP GUIDED THEORY WALKTHROUGH TOUR */}
          <div id="hub-mod-walkthrough" className="scroll-mt-28">
            <TheoryWalkthroughTour theory={selectedTheory} />
          </div>

          {/* REAL-TIME INTERACTIVE ECONOMIC FORMULA CALCULATOR */}
          <section id="hub-mod-calculator" className="scroll-mt-28 glass-bento p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6E2DA] pb-3">
          <div className="flex items-start gap-2.5">
            <Calculator className="mt-0.5 h-5 w-5 shrink-0 text-[#E3120B]" aria-hidden="true" />
            <div>
              <h3 className="font-serif text-lg font-bold text-[#121212]">
                {calcSpec.modelName}
              </h3>
              <p className="mt-0.5 font-mono-tabular text-xs text-[#59554E]">
                Rumus aktif: <strong className="text-[#121212]">{calcSpec.equationDisplay}</strong>
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {calcSpec.variables.some((v) => v.liveIndicatorCode) && (
              <button
                type="button"
                onClick={handleApplyLiveDataToCalculator}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#006BA2]/40 bg-[#EFF6FF] px-3 py-1.5 text-xs font-semibold text-[#006BA2] hover:bg-[#DBEAFE] whitespace-nowrap shrink-0"
              >
                <Database className="h-3.5 w-3.5" aria-hidden="true" />
                Isi Variabel dari Data Live RI
              </button>
            )}
            <button
              type="button"
              onClick={handleResetCalculator}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#D6D1C7] bg-white px-3 py-1.5 text-xs font-medium text-[#3F3D39] hover:border-[#E3120B] hover:text-[#E3120B] whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reset Variabel
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
          {/* Variable Inputs */}
          <div className="space-y-3 lg:col-span-5">
            <div className="text-xs font-semibold text-[#59554E]">
              Masukkan Nilai Variabel Ekonomi (Simulasi Real-Time)
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1">
              {calcSpec.variables.map((variable) => {
                const currentVal = calcValues[variable.key] ?? variable.defaultValue;
                const liveMatch = variable.liveIndicatorCode
                  ? indicators.find((i) => i.code === variable.liveIndicatorCode)
                  : undefined;
                return (
                  <div
                    key={variable.key}
                    className="rounded-lg border border-[#D6D1C7] bg-[#FAF8F4] p-3 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <label
                        htmlFor={`calc-var-${variable.key}`}
                        className="font-semibold text-[#121212]"
                      >
                        <span className="font-mono-tabular text-[#E3120B] mr-1.5">
                          {variable.symbol}
                        </span>
                        {variable.label}
                      </label>
                      <span className="font-mono-tabular text-[11px] text-[#59554E]">
                        {variable.unit}
                      </span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <input
                        id={`calc-var-${variable.key}`}
                        type="number"
                        step={variable.step}
                        min={variable.min}
                        max={variable.max}
                        value={currentVal}
                        onChange={(e) => {
                          const parsed = Number(e.target.value);
                          setCalcValues((prev) => ({
                            ...prev,
                            [variable.key]: Number.isFinite(parsed) ? parsed : 0,
                          }));
                        }}
                        className="font-mono-tabular w-28 rounded border border-[#C9C3B8] bg-white px-2.5 py-1.5 text-sm font-bold text-[#121212] outline-none focus:border-[#E3120B]"
                      />
                      {variable.min !== undefined && variable.max !== undefined && (
                        <input
                          type="range"
                          aria-label={`Slider ${variable.label}`}
                          min={variable.min}
                          max={variable.max}
                          step={variable.step}
                          value={Math.min(variable.max, Math.max(variable.min, currentVal))}
                          onChange={(e) =>
                            setCalcValues((prev) => ({
                              ...prev,
                              [variable.key]: Number(e.target.value),
                            }))
                          }
                          className="flex-1 accent-[#E3120B] cursor-pointer"
                        />
                      )}
                    </div>
                    {liveMatch && liveMatch.latestValue !== null && (
                      <div className="font-mono-tabular text-[11px] text-[#006BA2]">
                        Referensi live {liveMatch.code}: {formatNumber(liveMatch.latestValue, 2)} {liveMatch.unit}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Computed Results, Step-by-Step Substitution & Sensitivity Curve */}
          <div className="space-y-4 lg:col-span-7">
            <div className="rounded-lg border border-[#D6D1C7] bg-white p-4 space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-xs font-semibold text-[#59554E]">
                  {calcResult.primaryResult.label}
                </span>
                <span
                  className={`font-mono-tabular text-2xl font-bold ${
                    calcResult.primaryResult.tone === "positive"
                      ? "text-[#146C43]"
                      : calcResult.primaryResult.tone === "negative"
                      ? "text-[#B91C1C]"
                      : "text-[#121212]"
                  }`}
                >
                  {calcResult.primaryResult.value}
                </span>
              </div>
              <p className="text-xs leading-relaxed text-[#3F3D39]">
                {calcResult.primaryResult.interpretation}
              </p>

              <div className="grid grid-cols-1 gap-2.5 border-t border-[#EDE9E0] pt-3 sm:grid-cols-3">
                {calcResult.derivedMetrics.map((m) => (
                  <div
                    key={m.label}
                    className="rounded border border-[#E6E2DA] bg-[#FAF8F4] px-3 py-2"
                  >
                    <div className="text-[11px] text-[#59554E]">{m.label}</div>
                    <div className="mt-0.5 font-mono-tabular text-sm font-bold text-[#121212]">
                      {m.value}
                    </div>
                  </div>
                ))}
              </div>

              <div className="border-t border-[#EDE9E0] pt-3">
                <div className="text-[11px] font-semibold text-[#59554E]">
                  Rincian Substitusi Perhitungan
                </div>
                <ol className="mt-1.5 space-y-1 font-mono-tabular text-xs text-[#2C2A27]">
                  {calcResult.steps.map((step, i) => (
                    <li key={i}>{step}</li>
                  ))}
                </ol>
              </div>
            </div>

            <ChartContainer
              title="Kurva Sensitivitas Variabel Utama (Real-Time)"
              subtitle="Menunjukkan respons hasil kalkulasi saat variabel input utama bergerak di sekitar nilai Anda"
              option={calcResult.sensitivityChartOption}
              height={220}
            />
          </div>
        </div>

        {/* Save Scenario Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E6E2DA] pt-4">
          <div className="flex flex-1 flex-wrap items-center gap-2 min-w-[260px]">
            <input
              type="text"
              aria-label="Nama skenario simulasi"
              value={scenarioNameInput}
              onChange={(e) => setScenarioNameInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") void handleSaveScenario();
              }}
              placeholder={`Beri nama skenario (mis. Dasar / Shock ${selectedTheory.jelCode})...`}
              className="flex-1 min-w-[220px] rounded-md border border-[#C9C3B8] bg-white px-3 py-1.5 text-xs text-[#121212] placeholder-[#7B766D] outline-none focus:border-[#E3120B]"
            />
            <button
              type="button"
              onClick={() => void handleSaveScenario()}
              className="btn-red-gradient inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <Save className="h-3.5 w-3.5" aria-hidden="true" />
              Simpan ke Database Lokal
            </button>
          </div>
          {scenarioMsg && (
            <div className="text-xs font-semibold text-[#146C43]">
              {scenarioMsg}
            </div>
          )}
        </div>
      </section>

      {/* SAVED SCENARIOS COMPARISON WORKBENCH (INDEXEDDB LOCAL DATABASE) */}
      <section id="hub-mod-scenarios" className="scroll-mt-28 glass-bento p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6E2DA] pb-3">
          <div>
            <h3 className="font-serif text-lg font-bold text-[#121212]">
              Komparasi Multi-Skenario Tersimpan (Database Lokal IndexedDB)
            </h3>
            <p className="text-xs text-[#59554E]">
              Simpan beberapa konfigurasi parameter untuk membandingkan dampak ekonomi antar-skenario secara berdampingan ({savedScenarios.length} total skenario di perangkat Anda)
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setScenarioScope("current_model")}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                scenarioScope === "current_model"
                  ? "btn-red-gradient"
                  : "border border-[#D6D1C7] bg-white text-[#3F3D39] hover:border-[#E3120B]"
              }`}
            >
              Model Ini ({specScenarios.length})
            </button>
            <button
              type="button"
              onClick={() => setScenarioScope("all")}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                scenarioScope === "all"
                  ? "btn-red-gradient"
                  : "border border-[#D6D1C7] bg-white text-[#3F3D39] hover:border-[#E3120B]"
              }`}
            >
              Semua Model ({savedScenarios.length})
            </button>
            {visibleScenarios.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={handleExportScenariosCsv}
                  className="inline-flex items-center gap-1 rounded-md border border-[#D6D1C7] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#146C43] hover:border-[#146C43] whitespace-nowrap shrink-0"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  CSV Skenario
                </button>
                <button
                  type="button"
                  onClick={() => void handleClearScenarios()}
                  className="inline-flex items-center gap-1 rounded-md border border-[#D6D1C7] bg-white px-2.5 py-1.5 text-xs font-medium text-[#B91C1C] hover:border-[#B91C1C] whitespace-nowrap shrink-0"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Bersihkan
                </button>
              </>
            )}
          </div>
        </div>

        {visibleScenarios.length === 0 ? (
          <div className="rounded-lg border border-[#E6E2DA] bg-[#FAF8F4] px-4 py-6 text-center text-xs text-[#59554E]">
            Belum ada skenario tersimpan pada filter ini. Ubah variabel kalkulator di atas lalu klik{" "}
            <strong className="text-[#121212]">Simpan ke Database Lokal</strong> untuk mulai membandingkan skenario.
          </div>
        ) : (
          <div className="space-y-4">
            {rechartsComparisonDataset && (
              <MultiScenarioRechartsPanel
                title={`Grafik Perbandingan Multi-Skenario (${Math.min(6, specScenarios.length)} Tersimpan — ${calcSpec.modelName})`}
                subtitle="Pilih mode Garis, Area, atau Batang, serta klik chip skenario untuk membandingkan dampak antar-simulasi secara interaktif"
                dataset={rechartsComparisonDataset}
                includeLive={includeLiveInComparison}
                onToggleIncludeLive={() => setIncludeLiveInComparison((v) => !v)}
              />
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#D6D1C7] bg-[#F4F1EA] text-[11px] text-[#59554E]">
                  <tr>
                    <th className="py-2 px-3 font-semibold">Nama Skenario</th>
                    <th className="py-2 px-3 font-semibold">Teori &amp; Model</th>
                    <th className="py-2 px-3 font-semibold">Parameter Input</th>
                    <th className="py-2 px-3 text-right font-semibold">Hasil Utama</th>
                    <th className="py-2 px-3 font-semibold">Metrik Turunan</th>
                    <th className="py-2 px-3 text-right font-semibold">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDE9E0]">
                  {visibleScenarios.map((sc) => {
                    let varsObj: Record<string, number> = {};
                    let derivedArr: Array<{ label: string; value: string }> = [];
                    try {
                      varsObj = JSON.parse(sc.variablesJson);
                    } catch {}
                    try {
                      derivedArr = JSON.parse(sc.derivedMetricsJson);
                    } catch {}
                    const varSummary = Object.entries(varsObj)
                      .map(([k, val]) => `${k}=${val}`)
                      .join(" · ");

                    return (
                      <tr key={sc.id ?? `${sc.scenarioName}-${sc.createdAt}`} className="hover:bg-[#FAF8F4]">
                        <td className="py-2.5 px-3">
                          <div className="font-semibold text-[#121212]">{sc.scenarioName}</div>
                          <div className="font-mono-tabular text-[11px] text-[#59554E]">
                            {new Date(sc.createdAt).toLocaleString("id-ID")}
                          </div>
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="font-medium text-[#121212]">{sc.theoryTitle}</div>
                          <div className="text-[11px] text-[#59554E]">{sc.theoryId} · {sc.modelName}</div>
                        </td>
                        <td className="py-2.5 px-3 font-mono-tabular text-[11px] text-[#3F3D39]">
                          {varSummary}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <div className="font-mono-tabular font-bold text-[#E3120B]">{sc.primaryValue}</div>
                          <div className="text-[10px] text-[#59554E]">{sc.primaryLabel}</div>
                        </td>
                        <td className="py-2.5 px-3 text-[11px] text-[#3F3D39]">
                          {derivedArr.slice(0, 2).map((d) => (
                            <div key={d.label} className="font-mono-tabular">
                              {d.label}: <strong className="text-[#121212]">{d.value}</strong>
                            </div>
                          ))}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleLoadScenario(sc)}
                              className="inline-flex items-center gap-1 rounded border border-[#D6D1C7] bg-white px-2 py-1 text-[11px] font-semibold text-[#006BA2] hover:border-[#006BA2] whitespace-nowrap"
                            >
                              <FolderOpen className="h-3 w-3" aria-hidden="true" />
                              Muat
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteScenario(sc.id)}
                              aria-label={`Hapus skenario ${sc.scenarioName}`}
                              className="rounded border border-[#D6D1C7] bg-white p-1 text-[#B91C1C] hover:border-[#B91C1C]"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* FULL 2,000-THEORY ENCYCLOPEDIA EXPLORER */}
      <section id="hub-mod-encyclopedia" className="scroll-mt-28 glass-bento p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6E2DA] pb-3">
          <div>
            <h3 className="font-serif text-lg font-bold text-[#121212]">
              Direktori Lengkap {TOTAL_THEORY_COUNT.toLocaleString("id-ID")} Teori Ekonomi (Klasifikasi JEL)
            </h3>
            <p className="text-xs text-[#59554E]">
              Menampilkan{" "}
              <strong className="font-mono-tabular text-[#121212]">
                {filteredTheories.length.toLocaleString("id-ID")}
              </strong>{" "}
              teori · Halaman{" "}
              <strong className="font-mono-tabular text-[#121212]">
                {safePage} / {totalPages}
              </strong>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[#59554E]" aria-hidden="true" />
              <input
                type="text"
                aria-label="Cari di antara 2.000 teori ekonomi"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari teori, tokoh, JEL, atau rumus..."
                className="w-64 rounded-md border border-[#C9C3B8] bg-white py-1.5 pl-8 pr-3 text-xs text-[#121212] placeholder-[#7B766D] outline-none focus:border-[#E3120B] sm:w-72"
              />
            </div>

            <select
              aria-label="Filter mesin grafik"
              value={chartFilter}
              onChange={(e) =>
                setChartFilter(e.target.value as TheoryChartArchetype | "ALL")
              }
              className="rounded-md border border-[#C9C3B8] bg-white px-2.5 py-1.5 text-xs text-[#121212]"
            >
              <option value="ALL">Semua Jenis Grafik (12)</option>
              {(Object.keys(CHART_ARCHETYPE_LABELS) as TheoryChartArchetype[]).map(
                (key) => (
                  <option key={key} value={key}>
                    {CHART_ARCHETYPE_LABELS[key]}
                  </option>
                )
              )}
            </select>

            <button
              type="button"
              onClick={() => setFlagshipOnly((v) => !v)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                flagshipOnly
                  ? "btn-red-gradient"
                  : "border border-[#C9C3B8] bg-white text-[#3F3D39] hover:border-[#E3120B]"
              }`}
            >
              {flagshipOnly ? "Hanya Teori Utama" : "Semua 2.000 Teori"}
            </button>
          </div>
        </div>

        {/* 16 JEL Domain Filter Strip */}
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setDomainFilter("ALL")}
            className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              domainFilter === "ALL"
                ? "btn-red-gradient"
                : "border border-[#D6D1C7] bg-white text-[#3F3D39] hover:border-[#E3120B]"
            }`}
          >
            Semua Domain ({TOTAL_THEORY_COUNT})
          </button>
          {JEL_DOMAINS.map((dom) => {
            const count = domainCounts.get(dom.id) ?? 0;
            const active = domainFilter === dom.id;
            return (
              <button
                key={dom.id}
                type="button"
                onClick={() => setDomainFilter(dom.id)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? "btn-red-gradient"
                    : "border border-[#D6D1C7] bg-white text-[#3F3D39] hover:border-[#E3120B]"
                }`}
              >
                JEL {dom.jelPrefix}: {dom.labelId} ({count})
              </button>
            );
          })}
        </div>

        {/* Paginated Theory Grid (24 items/page -> instant rendering) */}
        {pageItems.length === 0 ? (
          <div className="rounded-lg border border-[#E6E2DA] bg-[#FAF8F4] py-10 text-center text-xs text-[#59554E]">
            Tidak ditemukan teori ekonomi yang sesuai filter pencarian Anda.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {pageItems.map((theory) => {
              const active = theory.id === selectedTheory.id;
              const done = learnedIds.includes(theory.id);
              return (
                <button
                  key={theory.id}
                  type="button"
                  onClick={() => handleSelectTheory(theory)}
                  className={`flex flex-col justify-between rounded-lg border p-3.5 text-left transition-all ${
                    active
                      ? "border-[#E3120B] bg-[#FEF2F2]/60 shadow-sm"
                      : "border-[#D6D1C7] bg-white hover:border-[#121212]"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-[11px] text-[#59554E]">
                      <span>
                        <strong className="font-mono-tabular text-[#E3120B]">
                          {theory.id}
                        </strong>{" "}
                        · JEL {theory.jelCode} · {theory.year}
                      </span>
                      {done && (
                        <span className="font-semibold text-[#146C43]">
                          Dipahami
                        </span>
                      )}
                    </div>
                    <h4 className="mt-1 font-serif text-sm font-bold leading-snug text-[#121212]">
                      {theory.titleId}
                    </h4>
                    <div className="mt-1 truncate text-[11px] text-[#59554E]">
                      {theory.economist}
                    </div>
                  </div>
                  <div className="mt-2.5 border-t border-[#EDE9E0] pt-2 font-mono-tabular truncate text-[11px] text-[#3F3D39]">
                    {theory.formula}
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {/* Pagination Controls */}
        {totalPages > 1 && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E6E2DA] pt-3">
            <div className="text-xs text-[#59554E]">
              Menampilkan indeks{" "}
              <span className="font-mono-tabular font-semibold text-[#121212]">
                {(safePage - 1) * PAGE_SIZE + 1}–
                {Math.min(safePage * PAGE_SIZE, filteredTheories.length)}
              </span>{" "}
              dari{" "}
              <span className="font-mono-tabular font-semibold text-[#121212]">
                {filteredTheories.length.toLocaleString("id-ID")}
              </span>{" "}
              teori
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage(1)}
                className="rounded border border-[#D6D1C7] bg-white px-2.5 py-1 text-xs font-medium text-[#121212] disabled:opacity-40"
              >
                Awal
              </button>
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded border border-[#D6D1C7] bg-white px-2.5 py-1 text-xs font-medium text-[#121212] disabled:opacity-40"
              >
                Sebelumnya
              </button>
              <span className="font-mono-tabular px-2 text-xs font-semibold text-[#121212]">
                {safePage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="rounded border border-[#D6D1C7] bg-white px-2.5 py-1 text-xs font-medium text-[#121212] disabled:opacity-40"
              >
                Berikutnya
              </button>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage(totalPages)}
                className="rounded border border-[#D6D1C7] bg-white px-2.5 py-1 text-xs font-medium text-[#121212] disabled:opacity-40"
              >
                Akhir
              </button>
            </div>
          </div>
        )}
      </section>
        </>
      )}

      {/* FLOATING BEHAVIORAL ECONOMICS & COGNITIVE BIAS STUDY LAB */}
      <BehavioralEconomicsDrawer
        activeTheory={selectedTheory}
        open={behavioralDrawerOpen}
        onOpenChange={setBehavioralDrawerOpen}
      />
    </div>
  );
}
