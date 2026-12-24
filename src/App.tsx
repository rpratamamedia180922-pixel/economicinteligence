import { useEffect, useRef, useState } from "react";
import {
  Activity,
  ArrowLeftRight,
  Bell,
  Columns2,
  Maximize2,
  Menu,
  Minimize2,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Sun,
  X,
} from "lucide-react";
import { CommandPalette } from "./components/CommandPalette";
import { CorporateStressCockpitPanel } from "./components/CorporateStressCockpitPanel";
import { MacroTickerBar } from "./components/MacroTickerBar";
import {
  HubHeaderBar,
  findHubForNav,
  getVisibleHubs,
} from "./components/HubNavigation";
import { SectorVulnerabilityMatrixPanel } from "./components/SectorVulnerabilityMatrixPanel";
import { ErrorState, LoadingSkeleton, SectionHeader } from "./components/UiPrimitives";
import { apiFetch } from "./lib/apiClient";
import { SupportedCurrency } from "./lib/formatters";
import {
  IndicatorSummary,
  NavSectionId,
  UserProfile,
  useAppStore,
} from "./store/useAppStore";
import { AiResearchWorkspaceView } from "./views/AiResearchWorkspaceView";
import { DataCenterView } from "./views/DataCenterView";
import { DevelopmentCenterView } from "./views/DevelopmentCenterView";
import { ExecutiveOverviewView } from "./views/ExecutiveOverviewView";
import { ForecastingView } from "./views/ForecastingView";
import { MacroOsIntelligenceView } from "./views/MacroOsIntelligenceView";
import { MacroSectorViews } from "./views/MacroSectorViews";
import { Phase5ForecastingSuiteView } from "./views/Phase5ForecastingSuiteView";
import { ReportsAdminView } from "./views/ReportsAdminView";
import { RiskRadarView } from "./views/RiskRadarView";
import { EconomicAnalyticsView } from "./views/EconomicAnalyticsView";
import { EconomicTheoriesHubView } from "./views/EconomicTheoriesHubView";
import { ErdArchitectureView } from "./views/ErdArchitectureView";

const SPLIT_PANEL_OPTIONS: Array<{ id: NavSectionId; labelId: string; labelEn: string }> = [
  { id: "executive_overview", labelId: "Ringkasan Eksekutif", labelEn: "Executive Overview" },
  { id: "economic_theories", labelId: "Hub Pembelajaran 2.000 Teori", labelEn: "2,000 Economic Theories Hub" },
  { id: "financial_impact", labelId: "Kokpit Stres Korporasi & Sektor", labelEn: "Corporate & Sector Stress" },
  { id: "macro_os_lab", labelId: "Macro Intelligence Lab", labelEn: "Macro Intelligence Lab" },
  { id: "erd_architecture", labelId: "Peta ERD & Relasi (79 Tabel)", labelEn: "ERD & Relation Map" },
  { id: "hub_15_explorer", labelId: "Explorer 15 Hub Makro", labelEn: "15 Macro Hubs Explorer" },
  { id: "risk_radar", labelId: "Radar Risiko Ekonomi", labelEn: "Economic Risk Radar" },
  { id: "forecasting", labelId: "Proyeksi & Nowcasting", labelEn: "Forecasting & Nowcasting" },
  { id: "p5_dashboard", labelId: "Suite Ekonometrika & ML", labelEn: "Econometrics & ML Suite" },
  { id: "analytics_overview", labelId: "Ringkasan Analitik", labelEn: "Analytics Overview" },
  { id: "p4_correlation", labelId: "Korelasi Makro", labelEn: "Macro Correlation" },
  { id: "ai_workspace", labelId: "Riset AI Makro", labelEn: "AI Macro Research" },
  { id: "reports", labelId: "Laporan & Publikasi", labelEn: "Reports & Publications" },
  { id: "data_center", labelId: "Pusat Data Ekonomi", labelEn: "Economic Data Center" },
];

export default function App() {
  const {
    user,
    indicators,
    activeNav,
    language,
    currency,
    periodFilter,
    globalSearch,
    unreadAlertCount,
    syncStatus,
    theme,
    presentationMode,
    sidebarCollapsed,
    splitScreenMode,
    splitSecondaryNav,
    setTheme,
    setPresentationMode,
    setSidebarCollapsed,
    setSplitScreenMode,
    setSplitSecondaryNav,
    setBootstrap,
    setActiveNav,
    setLanguage,
    setCurrency,
    setPeriodFilter,
    setGlobalSearch,
    setIndicators,
    setUnreadAlertCount,
  } = useAppStore();

  const [bootLoading, setBootLoading] = useState(false);
  const [bootError, setBootError] = useState<string | null>(null);
  const [analytics, setAnalytics] = useState<any>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [focusIndicatorCode, setFocusIndicatorCode] = useState<string | null>(null);
  const [globalNotice, setGlobalNotice] = useState<string | null>(null);
  const [syncingLive, setSyncingLive] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(false);
  const [lastLiveSyncAt, setLastLiveSyncAt] = useState<string | null>(null);
  const [stressTab, setStressTab] = useState<"corporate" | "sector" | "both">("corporate");
  const mobileMenuTriggerRef = useRef<HTMLButtonElement | null>(null);
  const mobileMenuCloseRef = useRef<HTMLButtonElement | null>(null);
  const mobileDrawerRef = useRef<HTMLElement | null>(null);
  const mobileMenuWasOpen = useRef(false);

  const loadIndicatorsAndAnalytics = async () => {
    const [indRes, analyticsRes] = await Promise.all([
      apiFetch<{ indicators: IndicatorSummary[] }>("/api/v1/indicators"),
      apiFetch<any>("/api/v1/analytics/overview"),
    ]);
    setIndicators(indRes.indicators);
    setAnalytics(analyticsRes);
  };

  const loadAlertsCount = async () => {
    try {
      const res = await apiFetch<{ alerts: Array<{ isAcknowledged: boolean }> }>(
        "/api/v1/risk/overview"
      );
      setUnreadAlertCount(res.alerts.filter((a) => !a.isAcknowledged).length);
    } catch {
      // ignore non-fatal alert badge refresh
    }
  };

  const initializeAuthenticatedWorkspace = async () => {
    setBootLoading(true);
    setBootError(null);
    try {
      const boot = await apiFetch<{
        user: UserProfile;
        preferences: { watchlistCodes?: string[] };
      }>("/api/v1/bootstrap");

      setBootstrap({
        user: boot.user,
        watchlistCodes: boot.preferences?.watchlistCodes ?? [],
      });

      await loadIndicatorsAndAnalytics();
      await loadAlertsCount();

    } catch (err) {
      setBootError(err instanceof Error ? err.message : "Gagal menginisialisasi platform.");
    } finally {
      setBootLoading(false);
    }
  };

  useEffect(() => {
    void initializeAuthenticatedWorkspace();
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  useEffect(() => {
    const handleGlobalKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((open) => !open);
      } else if (e.key === "Escape" && presentationMode) {
        setPresentationMode(false);
        try {
          if (document.fullscreenElement) void document.exitFullscreen();
        } catch {}
      }
    };
    window.addEventListener("keydown", handleGlobalKey);
    return () => window.removeEventListener("keydown", handleGlobalKey);
  }, [presentationMode, setPresentationMode]);

  const togglePresentationMode = () => {
    const next = !presentationMode;
    setPresentationMode(next);
    try {
      if (next && document.documentElement.requestFullscreen && !document.fullscreenElement) {
        void document.documentElement.requestFullscreen().catch(() => {});
      } else if (!next && document.fullscreenElement) {
        void document.exitFullscreen().catch(() => {});
      }
    } catch {}
  };

  const handleGlobalLiveSync = async () => {
    if (syncingLive) return;
    setSyncingLive(true);
    setGlobalNotice("Menyinkronkan data live dari World Bank & ECB Frankfurter...");
    try {
      const res = await apiFetch<{
        results: Array<{ sourceCode: string; status: string; recordsIngested: number; recordsUpdated: number }>;
      }>("/api/v1/macro-os/sync-live", { method: "POST" });
      await loadIndicatorsAndAnalytics();
      setLastLiveSyncAt(new Date().toISOString());
      const summary = res.results
        .map((r) => `${r.sourceCode}: +${r.recordsIngested}/~${r.recordsUpdated}`)
        .join(" · ");
      setGlobalNotice(`Sinkronisasi live selesai — ${summary}`);
      setTimeout(() => setGlobalNotice(null), 5000);
    } catch (err) {
      setGlobalNotice(err instanceof Error ? err.message : "Sinkronisasi live gagal.");
      setTimeout(() => setGlobalNotice(null), 5000);
    } finally {
      setSyncingLive(false);
    }
  };

  useEffect(() => {
    if (!autoRefresh) return;
    const timer = window.setInterval(() => {
      void handleGlobalLiveSync();
    }, 5 * 60 * 1000);
    return () => window.clearInterval(timer);
  }, [autoRefresh]);

  useEffect(() => {
    if (!mobileMenuOpen) {
      if (mobileMenuWasOpen.current) {
        mobileMenuWasOpen.current = false;
        mobileMenuTriggerRef.current?.focus();
      }
      return;
    }

    mobileMenuWasOpen.current = true;
    mobileMenuCloseRef.current?.focus();
    const handleMenuKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileMenuOpen(false);
        return;
      }
      if (event.key !== "Tab") return;

      const focusable = mobileDrawerRef.current?.querySelectorAll<HTMLElement>(
        'button:not([disabled]), a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
      );
      if (!focusable?.length) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && (document.activeElement === first || !mobileDrawerRef.current?.contains(document.activeElement))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || !mobileDrawerRef.current?.contains(document.activeElement))) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener("keydown", handleMenuKeyDown);
    return () => window.removeEventListener("keydown", handleMenuKeyDown);
  }, [mobileMenuOpen]);

  const closeMobileMenu = () => {
    setMobileMenuOpen(false);
  };

  const visibleHubs = getVisibleHubs(user?.permissions ?? []);
  const activeHub =
    visibleHubs.find((h) => h.id === findHubForNav(activeNav).id) ??
    visibleHubs[0];

  const renderViewForNav = (navId: NavSectionId) => {
    if (bootLoading && !analytics) {
      return <LoadingSkeleton rows={8} />;
    }

    switch (navId) {
      case "executive_overview":
        return (
          <ExecutiveOverviewView
            analytics={analytics}
            loading={bootLoading}
            alertsCount={unreadAlertCount}
            externalSelectedCode={focusIndicatorCode}
            onExternalSelectedConsumed={() => setFocusIndicatorCode(null)}
            onNavigate={(nav) => setActiveNav(nav)}
          />
        );
      case "financial_impact":
        return (
          <div className="space-y-4">
            <SectionHeader
              title="Kokpit Stres Keuangan Perusahaan & Matriks Sektor RI"
              subtitle="Simulasi real-time dampak kurs USD/IDR, BI Rate, PDB & inflasi terhadap EBITDA, beban bunga, arus kas bersih, serta kerentanan 6 sektor utama Bursa Indonesia"
              actions={
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setStressTab("corporate")}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-all ${
                      stressTab === "corporate"
                        ? "btn-red-gradient"
                        : "border border-[#D6D1C7] bg-white text-[#3F3D39] hover:border-[#E3120B]"
                    }`}
                  >
                    Stres Laba Rugi Korporasi
                  </button>
                  <button
                    type="button"
                    onClick={() => setStressTab("sector")}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-all ${
                      stressTab === "sector"
                        ? "btn-red-gradient"
                        : "border border-[#D6D1C7] bg-white text-[#3F3D39] hover:border-[#E3120B]"
                    }`}
                  >
                    Matriks Sektor (Bank/Tambang/Konsumer/Properti)
                  </button>
                  <button
                    type="button"
                    onClick={() => setStressTab("both")}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-all ${
                      stressTab === "both"
                        ? "btn-red-gradient"
                        : "border border-[#D6D1C7] bg-white text-[#3F3D39] hover:border-[#E3120B]"
                    }`}
                  >
                    Tampilkan Semua
                  </button>
                </div>
              }
            />
            {(stressTab === "corporate" || stressTab === "both") && <CorporateStressCockpitPanel />}
            {(stressTab === "sector" || stressTab === "both") && <SectorVulnerabilityMatrixPanel />}
          </div>
        );
      case "data_center":
        return (
          <DataCenterView
            mode="data_center"
            onRefreshIndicators={() => loadIndicatorsAndAnalytics()}
          />
        );
      case "erd_architecture":
        return <ErdArchitectureView onNavigate={(nav) => setActiveNav(nav)} />;
      case "economic_theories":
        return <EconomicTheoriesHubView />;
      case "data_sources":
        return (
          <DataCenterView
            mode="data_sources"
            onRefreshIndicators={() => loadIndicatorsAndAnalytics()}
          />
        );
      case "hub_15_explorer":
        return (
          <MacroOsIntelligenceView
            mode="hub_15_explorer"
            onNavigate={(nav) => setActiveNav(nav)}
            onDataSynced={loadIndicatorsAndAnalytics}
          />
        );
      case "macro_os_lab":
        return (
          <MacroOsIntelligenceView
            mode="macro_os_lab"
            onNavigate={(nav) => setActiveNav(nav)}
            onDataSynced={loadIndicatorsAndAnalytics}
          />
        );
      case "inflation":
      case "interest_rates":
      case "fx_intelligence":
      case "commodities":
      case "gdp_growth":
      case "labor":
      case "industry":
      case "global_macro":
        return (
          <MacroSectorViews
            section={navId}
            seriesByCode={analytics?.seriesByCode ?? {}}
            loading={bootLoading}
          />
        );
      case "forecasting":
        return <ForecastingView mode="forecasting" />;
      case "p5_dashboard":
      case "p5_workspace":
      case "p5_model_library":
      case "p5_model_comparison":
        return <Phase5ForecastingSuiteView mode={navId} />;
      case "model_governance":
        return <ForecastingView mode="model_governance" />;
      case "risk_radar":
        return <RiskRadarView onAlertsChanged={() => loadAlertsCount()} />;
      case "ai_workspace":
        return <AiResearchWorkspaceView />;
      case "reports":
        return <ReportsAdminView mode="reports" />;
      case "administration":
        return <ReportsAdminView mode="administration" />;
      case "development_center":
        return <DevelopmentCenterView />;
      case "analytics_overview":
      case "p4_indicator_calc":
      case "p4_correlation":
      case "p4_statistics":
      case "p4_cycle":
      case "p4_regime":
      case "p4_event_study":
      case "p4_country_compare":
      case "p4_industry_research":
      case "p4_research_workspace":
      case "p4_custom_indicator":
      case "p4_narrative":
        return <EconomicAnalyticsView mode={navId} />;
      default:
        return (
          <ExecutiveOverviewView
            analytics={analytics}
            loading={bootLoading}
            alertsCount={unreadAlertCount}
            onNavigate={(nav) => setActiveNav(nav)}
          />
        );
    }
  };

  return (
    <div className="app-shell flex min-h-screen bg-[#F4F1EA] text-[#121212]">
      {/* Desktop Sidebar (hidden in Presentation Mode) */}
      {!presentationMode && (
      <aside
        inert={mobileMenuOpen}
        className={`desktop-sidebar hidden shrink-0 flex-col border-r border-[#D6D1C7] bg-white transition-[width] duration-200 lg:flex ${
          sidebarCollapsed ? "w-16" : "w-56"
        }`}
      >
        <div className={`sidebar-brand flex items-center border-b border-[#D6D1C7] py-3 ${sidebarCollapsed ? "justify-center px-2" : "justify-between gap-2 px-3.5"}`}>
          {!sidebarCollapsed && (
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="sidebar-brand-mark shrink-0">
                <Activity className="h-4 w-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <div className="font-serif text-[13px] font-bold leading-tight tracking-tight text-[#121212]">
                  Economic Intelligence
                </div>
                <div className="mt-0.5 text-[10px] font-medium tracking-wide text-[#59554E]">
                  Indonesia &amp; Global Brief
                </div>
              </div>
            </div>
          )}
          <button
            type="button"
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            aria-label={sidebarCollapsed ? "Perluas sidebar navigasi" : "Ciutkan sidebar menjadi mode ikon"}
            title={sidebarCollapsed ? "Perluas Sidebar" : "Ciutkan Sidebar"}
            className="rounded-[2px] border border-[#D6D1C7] bg-[#F4F1EA]/70 p-1 text-[#59554E] transition-colors hover:border-[#E3120B] hover:text-[#E3120B]"
          >
            {sidebarCollapsed ? <PanelLeftOpen className="h-3.5 w-3.5" /> : <PanelLeftClose className="h-3.5 w-3.5" />}
          </button>
        </div>

        <nav aria-label="Primary navigation" className="sidebar-nav flex-1 space-y-0.5 overflow-y-auto px-2 py-2.5">
          {visibleHubs.map((hub, idx) => {
            const Icon = hub.icon;
            const active = activeHub?.id === hub.id;
            const sectionLabel = language === "en" ? hub.sectionLabelEn : hub.sectionLabelId;
            const prevSection =
              idx > 0
                ? language === "en"
                  ? visibleHubs[idx - 1].sectionLabelEn
                  : visibleHubs[idx - 1].sectionLabelId
                : null;
            const showHeader = !sidebarCollapsed && sectionLabel !== prevSection;
            const showRiskDot = hub.id === "hub_forecast_risk" && unreadAlertCount > 0;
            const hubTitle = language === "en" ? hub.labelEn : hub.labelId;
            return (
              <div key={hub.id}>
                {showHeader && (
                  <div
                    className={`px-2.5 text-[10px] font-bold tracking-[0.06em] text-[#E3120B] ${
                      idx > 0 ? "mt-3 border-t border-[#E6E2DA] pt-2.5" : ""
                    } mb-1`}
                  >
                    {sectionLabel}
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => setActiveNav(hub.defaultNav)}
                  aria-current={active ? "page" : undefined}
                  title={hubTitle}
                  className={`flex w-full items-center rounded-[2px] py-1.5 text-left text-xs transition-colors ${
                    sidebarCollapsed ? "justify-center px-1" : "justify-between gap-2 px-2.5"
                  } ${
                    active
                      ? "bg-[#F4F1EA] font-semibold text-[#121212]"
                      : "font-medium text-[#3F3D39] hover:bg-[#FAF8F4] hover:text-[#121212]"
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <Icon className={`h-4 w-4 shrink-0 ${active ? "text-[#E3120B]" : "text-[#59554E]"}`} />
                    {!sidebarCollapsed && <span className="truncate">{hubTitle}</span>}
                  </span>
                  {!sidebarCollapsed && (
                    <span className="flex shrink-0 items-center gap-1">
                      {showRiskDot && (
                        <span className="font-mono-tabular inline-flex items-center gap-1 text-[10px] font-bold text-[#B91C1C]">
                          <span className="anim-live-dot" aria-hidden="true" />
                          {unreadAlertCount}
                        </span>
                      )}
                      <span className="font-mono-tabular text-[10px] text-[#59554E]">
                        {hub.tabs.length}
                      </span>
                    </span>
                  )}
                </button>
              </div>
            );
          })}
        </nav>

        <div className={`sidebar-footer border-t border-[#D6D1C7] py-2.5 text-[10px] text-[#59554E] ${sidebarCollapsed ? "px-2 text-center" : "px-3.5"}`}>
          {sidebarCollapsed ? (
            <span className="inline-flex items-center justify-center" title={`${user?.email} (${syncStatus})`}>
              <span className="anim-live-dot" aria-hidden="true" />
            </span>
          ) : (
            <>
              <div className="truncate font-semibold text-[#121212]">{user?.email}</div>
              <div className="mt-0.5 flex items-center justify-between">
                <span>{user?.role}</span>
                <span className="inline-flex items-center gap-1.5 font-medium text-[#146C43]">
                  <span className="anim-live-dot" aria-hidden="true" />
                  {syncStatus === "online" ? "Tersinkron" : syncStatus}
                </span>
              </div>
            </>
          )}
        </div>
      </aside>
      )}

      {/* Mobile Drawer Sidebar */}
      {mobileMenuOpen && (
        <div className="mobile-drawer fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true" aria-label="Main navigation">
          <button type="button" className="mobile-backdrop anim-backdrop-in fixed inset-0" onClick={closeMobileMenu} aria-label="Close navigation" />
          <aside ref={mobileDrawerRef} className="mobile-drawer-panel anim-drawer-in relative z-10 flex w-72 flex-col border-r border-[#D6D1C7] bg-white">
            <div className="mobile-drawer-header flex items-center justify-between border-b border-[#D6D1C7] px-3.5 py-3">
              <span className="font-serif text-sm font-bold text-[#121212]">Economic Intelligence</span>
              <button ref={mobileMenuCloseRef} type="button" className="mobile-drawer-close" onClick={closeMobileMenu} aria-label="Close navigation">
                <X className="h-4 w-4 text-[#121212]" />
              </button>
            </div>
            <nav id="mobile-primary-navigation" aria-label="Primary navigation" className="flex-1 space-y-0.5 overflow-y-auto p-2.5">
              {visibleHubs.map((hub) => {
                const Icon = hub.icon;
                const active = activeHub?.id === hub.id;
                return (
                  <button
                    key={hub.id}
                    type="button"
                    onClick={() => {
                      setActiveNav(hub.defaultNav);
                      closeMobileMenu();
                    }}
                    aria-current={active ? "page" : undefined}
                    className={`flex w-full items-center justify-between gap-2.5 rounded-[2px] px-2.5 py-2 text-left text-xs ${
                      active
                        ? "border-b border-[#E3120B] bg-[#F4F1EA] font-semibold text-[#121212]"
                        : "font-medium text-[#3F3D39] hover:bg-[#FAF8F4]"
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Icon className={`h-4 w-4 shrink-0 ${active ? "text-[#E3120B]" : "text-[#59554E]"}`} />
                      <span className="truncate">{language === "en" ? hub.labelEn : hub.labelId}</span>
                    </span>
                    <span className="font-mono-tabular text-[10px] text-[#59554E]">
                      {hub.tabs.length}
                    </span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div inert={mobileMenuOpen} className="flex min-w-0 flex-1 flex-col">
        {!presentationMode && (
        <MacroTickerBar
          indicators={indicators}
          language={language}
          syncing={syncingLive}
          autoRefresh={autoRefresh}
          lastSyncedAt={lastLiveSyncAt}
          onToggleAutoRefresh={() => setAutoRefresh((prev) => !prev)}
          onSyncNow={() => void handleGlobalLiveSync()}
          onSelectIndicator={(code) => {
            setFocusIndicatorCode(code);
            setActiveNav("executive_overview");
          }}
        />
        )}

        {/* Top Workspace Control Bar */}
        {!presentationMode && (
        <header className="app-topbar sticky top-0 z-30 flex flex-wrap items-center justify-between gap-2 border-b border-[#D6D1C7] bg-white/95 px-4 py-2 backdrop-blur">
          <div className="app-search-row flex items-center gap-2.5">
            <button
              type="button"
              ref={mobileMenuTriggerRef}
              onClick={() => setMobileMenuOpen(true)}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-primary-navigation"
              className="rounded-[2px] border border-[#C9C3B8] bg-white p-1.5 text-[#121212] lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </button>

            <div className="flex flex-1 items-center gap-2 min-w-0">
              <div className="app-search-field relative">
                <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[#59554E]" />
                <input
                  type="text"
                  aria-label="Cari indikator"
                  value={globalSearch}
                  onChange={(e) => setGlobalSearch(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") setActiveNav("data_center");
                  }}
                  placeholder="Cari indikator (CPI, BI Rate, USD/IDR)..."
                  className="w-48 rounded-[2px] border border-[#C9C3B8] bg-white py-1 pl-8 pr-3 text-xs text-[#121212] placeholder-[#7B766D] outline-none focus:border-[#E3120B] sm:w-64"
                />
              </div>
              <button
                type="button"
                onClick={() => setPaletteOpen(true)}
                className="hidden sm:inline-flex items-center gap-2 rounded-md border border-[#D6D1C7] bg-white/85 px-2.5 py-1.5 text-[11px] font-medium text-[#4A4640] transition-all hover:border-[#E3120B] hover:text-[#121212] whitespace-nowrap"
                title="Buka pencarian & navigasi cepat (Ctrl+K)"
              >
                <span>{language === "en" ? "Quick Jump" : "Navigasi Cepat"}</span>
                <kbd className="font-mono-tabular rounded border border-[#D6D1C7] bg-[#F4F1EA] px-1.5 py-0.5 text-[9px] font-bold text-[#59554E]">
                  Ctrl+K
                </kbd>
              </button>
            </div>
          </div>

          <div className="workspace-controls flex flex-wrap items-center gap-1.5">
            {/* Currency Selector */}
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value as SupportedCurrency)}
              aria-label="Currency Selector"
              className="font-mono-tabular rounded-[2px] border border-[#C9C3B8] bg-white px-2 py-1 text-xs text-[#121212]"
            >
              {["IDR", "USD", "EUR", "CNY", "JPY", "SGD", "MYR"].map((cur) => (
                <option key={cur} value={cur}>
                  {cur}
                </option>
              ))}
            </select>

            {/* Period Selector */}
            <select
              value={periodFilter}
              onChange={(e) => setPeriodFilter(e.target.value as "6M" | "12M" | "24M")}
              aria-label="Period Selector"
              className="font-mono-tabular rounded-[2px] border border-[#C9C3B8] bg-white px-2 py-1 text-xs text-[#121212]"
            >
              <option value="6M">6M</option>
              <option value="12M">12M</option>
              <option value="24M">24M</option>
            </select>

            {/* Language Toggle */}
            <button
              type="button"
              onClick={() => setLanguage(language === "id" ? "en" : "id")}
              aria-label={language === "id" ? "Switch to English" : "Ganti ke Bahasa Indonesia"}
              className="rounded-[2px] border border-[#C9C3B8] bg-white px-2.5 py-1 text-xs font-semibold text-[#121212] hover:border-[#121212]"
            >
              {language.toUpperCase()}
            </button>

            {/* Split-Screen Dual Panel Toggle */}
            <button
              type="button"
              onClick={() => setSplitScreenMode(!splitScreenMode)}
              aria-pressed={splitScreenMode}
              aria-label={splitScreenMode ? "Tutup Layar Terbelah" : "Aktifkan Layar Terbelah Dua Panel"}
              title={splitScreenMode ? "Tutup Layar Terbelah" : "Layar Terbelah — Analisis 2 Panel Bersamaan"}
              className={`inline-flex items-center gap-1 rounded-[2px] border px-2 py-1 text-[11px] font-semibold transition-colors ${
                splitScreenMode
                  ? "border-[#E3120B] bg-[#FEF2F2] text-[#E3120B]"
                  : "border-[#C9C3B8] bg-white text-[#121212] hover:border-[#006BA2] hover:text-[#006BA2]"
              }`}
            >
              <Columns2 className="h-3.5 w-3.5" />
              <span className="hidden md:inline">{splitScreenMode ? "2 Panel ON" : "Layar Terbelah"}</span>
            </button>

            {/* Presentation Mode Toggle */}
            <button
              type="button"
              onClick={togglePresentationMode}
              aria-label={presentationMode ? "Keluar Mode Presentasi" : "Mode Presentasi Rapat (Layar Penuh)"}
              title={presentationMode ? "Keluar Mode Presentasi (Esc)" : "Mode Presentasi Rapat (Tanpa Sidebar)"}
              className="rounded-[2px] border border-[#C9C3B8] bg-white p-1.5 text-[#121212] hover:border-[#006BA2] hover:text-[#006BA2]"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>

            {/* Theme Toggle (Dark Editorial Mode) */}
            <button
              type="button"
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              aria-label={theme === "dark" ? "Ganti ke mode terang" : "Ganti ke mode gelap editorial"}
              title={theme === "dark" ? "Mode Terang (Newsprint)" : "Mode Gelap Editorial"}
              className="rounded-[2px] border border-[#C9C3B8] bg-white p-1.5 text-[#121212] hover:border-[#E3120B] hover:text-[#E3120B]"
            >
              {theme === "dark" ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            </button>

            {/* Notification Bell */}
            <button
              type="button"
              onClick={() => setActiveNav("risk_radar")}
              aria-label={`Peringatan Risiko Ekonomi${unreadAlertCount > 0 ? `, ${unreadAlertCount} belum dibaca` : ""}`}
              className="relative rounded-[2px] border border-[#C9C3B8] bg-white p-1.5 text-[#121212] hover:border-[#E3120B] hover:text-[#E3120B]"
              title="Peringatan Risiko Ekonomi"
            >
              <Bell className="h-3.5 w-3.5" />
              {unreadAlertCount > 0 && (
                <span className="font-mono-tabular anim-badge-pop absolute -right-1 -top-1 rounded-[2px] bg-[#E3120B] px-1 text-[9px] font-bold text-white shadow-sm">
                  {unreadAlertCount}
                </span>
              )}
            </button>

          </div>
        </header>
        )}

        <main className={`app-content mx-auto w-full flex-1 ${presentationMode ? "max-w-[1720px] px-5 py-5 sm:px-8" : splitScreenMode ? "max-w-[1860px] p-3 sm:p-4" : "max-w-[1600px] p-3 sm:p-4"}`}>
          {bootError && (
            <div className="mb-4">
              <ErrorState
                message={bootError}
                onRetry={() => initializeAuthenticatedWorkspace()}
              />
            </div>
          )}
          {activeHub && !splitScreenMode && (
            <HubHeaderBar
              hub={activeHub}
              activeNav={activeNav}
              language={language}
              unreadAlertCount={unreadAlertCount}
              onSelectTab={(navId) => setActiveNav(navId)}
            />
          )}
          {globalNotice && (
            <div className="glass-bento glass-bento-info anim-badge-pop mb-3 px-4 py-2 text-xs font-medium text-[#006BA2]">
              {globalNotice}
            </div>
          )}
          {splitScreenMode ? (
            <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">
              <section className="min-w-0 rounded-xl border border-[#D6D1C7] bg-white/45 p-3">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#D6D1C7] pb-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono-tabular rounded bg-[#E3120B] px-1.5 py-0.5 text-[10px] font-bold text-white">
                      PANEL A
                    </span>
                    <select
                      aria-label="Pilih modul Panel A"
                      value={activeNav}
                      onChange={(e) => setActiveNav(e.target.value as NavSectionId)}
                      className="rounded border border-[#D6D1C7] bg-white px-2.5 py-1 text-xs font-semibold text-[#121212]"
                    >
                      {SPLIT_PANEL_OPTIONS.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {language === "en" ? opt.labelEn : opt.labelId}
                        </option>
                      ))}
                      {!SPLIT_PANEL_OPTIONS.some((o) => o.id === activeNav) && (
                        <option value={activeNav}>{activeNav}</option>
                      )}
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const prevPrimary = activeNav;
                      setActiveNav(splitSecondaryNav);
                      setSplitSecondaryNav(prevPrimary);
                    }}
                    className="inline-flex items-center gap-1 rounded border border-[#D6D1C7] bg-white px-2 py-1 text-[11px] font-medium text-[#3F3D39] hover:border-[#006BA2] hover:text-[#006BA2]"
                    title="Tukar posisi Panel A dan Panel B"
                  >
                    <ArrowLeftRight className="h-3 w-3" />
                    Tukar Panel
                  </button>
                </div>
                <div key={`split-a-${activeNav}`} className="anim-view-enter">
                  {renderViewForNav(activeNav)}
                </div>
              </section>

              <section className="min-w-0 rounded-xl border border-[#D6D1C7] bg-white/45 p-3">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#D6D1C7] pb-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono-tabular rounded bg-[#006BA2] px-1.5 py-0.5 text-[10px] font-bold text-white">
                      PANEL B
                    </span>
                    <select
                      aria-label="Pilih modul Panel B"
                      value={splitSecondaryNav}
                      onChange={(e) => setSplitSecondaryNav(e.target.value as NavSectionId)}
                      className="rounded border border-[#D6D1C7] bg-white px-2.5 py-1 text-xs font-semibold text-[#121212]"
                    >
                      {SPLIT_PANEL_OPTIONS.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {language === "en" ? opt.labelEn : opt.labelId}
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSplitScreenMode(false)}
                    className="inline-flex items-center gap-1 rounded border border-[#D6D1C7] bg-white px-2 py-1 text-[11px] font-medium text-[#59554E] hover:border-[#E3120B] hover:text-[#E3120B]"
                    title="Tutup mode layar terbelah"
                  >
                    <X className="h-3 w-3" />
                    Tutup Split
                  </button>
                </div>
                <div key={`split-b-${splitSecondaryNav}`} className="anim-view-enter">
                  {renderViewForNav(splitSecondaryNav)}
                </div>
              </section>
            </div>
          ) : (
            <div key={activeNav} className="anim-view-enter">
              {renderViewForNav(activeNav)}
            </div>
          )}
        </main>
      </div>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        indicators={indicators}
        language={language}
        onNavigate={(nav) => setActiveNav(nav)}
        onSelectIndicator={(code) => {
          setFocusIndicatorCode(code);
          setActiveNav("executive_overview");
        }}
        onToggleLanguage={() => setLanguage(language === "id" ? "en" : "id")}
        onSyncLive={() => void handleGlobalLiveSync()}
        splitScreenMode={splitScreenMode}
        onToggleSplitScreen={() => setSplitScreenMode(!splitScreenMode)}
      />

      {presentationMode && (
        <div className="no-print fixed bottom-4 right-4 z-50 flex items-center gap-2 rounded-lg border border-[#D6D1C7] bg-white/95 px-3 py-2 shadow-lg backdrop-blur">
          <span className="font-serif text-xs font-bold text-[#121212]">
            {language === "en" ? activeHub?.labelEn : activeHub?.labelId}
          </span>
          <span className="text-[#D6D1C7]">|</span>
          <button
            type="button"
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            title={theme === "dark" ? "Mode Terang" : "Mode Gelap Editorial"}
            className="rounded border border-[#D6D1C7] bg-[#F4F1EA] p-1.5 text-[#121212] hover:border-[#E3120B]"
          >
            {theme === "dark" ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={togglePresentationMode}
            className="btn-red-gradient inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-semibold"
          >
            <Minimize2 className="h-3.5 w-3.5" />
            Keluar Presentasi (Esc)
          </button>
        </div>
      )}
    </div>
  );
}
