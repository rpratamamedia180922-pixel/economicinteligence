import { useEffect, useRef, useState } from "react";
import {
  Activity,
  Bell,
  Menu,
  Search,
  X,
} from "lucide-react";
import {
  HubHeaderBar,
  findHubForNav,
  getVisibleHubs,
} from "./components/HubNavigation";
import { ErrorState, LoadingSkeleton } from "./components/UiPrimitives";
import { apiFetch } from "./lib/apiClient";
import { SupportedCurrency } from "./lib/formatters";
import {
  IndicatorSummary,
  UserProfile,
  useAppStore,
} from "./store/useAppStore";
import { AiResearchWorkspaceView } from "./views/AiResearchWorkspaceView";
import { DataCenterView } from "./views/DataCenterView";
import { DevelopmentCenterView } from "./views/DevelopmentCenterView";
import { ExecutiveOverviewView } from "./views/ExecutiveOverviewView";
import { ForecastingView } from "./views/ForecastingView";
import { MacroSectorViews } from "./views/MacroSectorViews";
import { ReportsAdminView } from "./views/ReportsAdminView";
import { RiskRadarView } from "./views/RiskRadarView";
import { EconomicAnalyticsView } from "./views/EconomicAnalyticsView";

export default function App() {
  const {
    user,
    activeNav,
    language,
    currency,
    periodFilter,
    globalSearch,
    unreadAlertCount,
    syncStatus,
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

  const renderMainView = () => {
    if (bootLoading && !analytics) {
      return <LoadingSkeleton rows={8} />;
    }

    switch (activeNav) {
      case "executive_overview":
        return (
          <ExecutiveOverviewView
            analytics={analytics}
            loading={bootLoading}
            alertsCount={unreadAlertCount}
            onNavigate={(nav) => setActiveNav(nav)}
          />
        );
      case "data_center":
        return (
          <DataCenterView
            mode="data_center"
            onRefreshIndicators={() => loadIndicatorsAndAnalytics()}
          />
        );
      case "data_sources":
        return (
          <DataCenterView
            mode="data_sources"
            onRefreshIndicators={() => loadIndicatorsAndAnalytics()}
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
            section={activeNav}
            seriesByCode={analytics?.seriesByCode ?? {}}
            loading={bootLoading}
          />
        );
      case "forecasting":
        return <ForecastingView mode="forecasting" />;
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
        return <EconomicAnalyticsView mode={activeNav} />;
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
      {/* Desktop Sidebar */}
      <aside inert={mobileMenuOpen} className="desktop-sidebar hidden w-56 shrink-0 flex-col border-r border-[#D6D1C7] bg-white lg:flex">
        <div className="sidebar-brand flex items-center gap-2.5 border-b border-[#D6D1C7] px-3.5 py-3">
          <div className="sidebar-brand-mark">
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
            const showHeader = sectionLabel !== prevSection;
            const showRiskDot = hub.id === "hub_forecast_risk" && unreadAlertCount > 0;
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
                  className={`flex w-full items-center justify-between gap-2 rounded-[2px] px-2.5 py-1.5 text-left text-xs transition-colors ${
                    active
                      ? "bg-[#F4F1EA] font-semibold text-[#121212]"
                      : "font-medium text-[#3F3D39] hover:bg-[#FAF8F4] hover:text-[#121212]"
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <Icon className={`h-3.5 w-3.5 shrink-0 ${active ? "text-[#E3120B]" : "text-[#59554E]"}`} />
                    <span className="truncate">{language === "en" ? hub.labelEn : hub.labelId}</span>
                  </span>
                  <span className="flex shrink-0 items-center gap-1">
                    {showRiskDot && (
                      <span className="font-mono-tabular text-[10px] font-bold text-[#B91C1C]">
                        {unreadAlertCount}
                      </span>
                    )}
                    <span className="font-mono-tabular text-[10px] text-[#59554E]">
                      {hub.tabs.length}
                    </span>
                  </span>
                </button>
              </div>
            );
          })}
        </nav>

        <div className="sidebar-footer border-t border-[#D6D1C7] px-3.5 py-2.5 text-[10px] text-[#59554E]">
          <div className="truncate font-semibold text-[#121212]">{user?.email}</div>
          <div className="mt-0.5 flex items-center justify-between">
            <span>{user?.role}</span>
            <span className="font-medium text-[#146C43]">
              {syncStatus === "online" ? "Tersinkron" : syncStatus}
            </span>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileMenuOpen && (
        <div className="mobile-drawer fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true" aria-label="Main navigation">
          <button type="button" className="mobile-backdrop fixed inset-0" onClick={closeMobileMenu} aria-label="Close navigation" />
          <aside ref={mobileDrawerRef} className="mobile-drawer-panel relative z-10 flex w-72 flex-col border-r border-[#D6D1C7] bg-white">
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
        {/* Top Workspace Control Bar */}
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
                <span className="font-mono-tabular absolute -right-1 -top-1 rounded-[2px] bg-[#E3120B] px-1 text-[9px] font-bold text-white">
                  {unreadAlertCount}
                </span>
              )}
            </button>

          </div>
        </header>

        <main className="app-content mx-auto w-full max-w-[1600px] flex-1 p-3 sm:p-4">
          {bootError && (
            <div className="mb-4">
              <ErrorState
                message={bootError}
                onRetry={() => initializeAuthenticatedWorkspace()}
              />
            </div>
          )}
          {activeHub && (
            <HubHeaderBar
              hub={activeHub}
              activeNav={activeNav}
              language={language}
              unreadAlertCount={unreadAlertCount}
              onSelectTab={(navId) => setActiveNav(navId)}
            />
          )}
          {renderMainView()}
        </main>
      </div>
    </div>
  );
}
