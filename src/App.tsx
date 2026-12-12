import { useEffect, useRef, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Bell,
  Bot,
  Compass,
  Cpu,
  Database,
  Globe,
  KeyRound,
  Layers,
  Lock,
  Menu,
  Rows3,
  Search,
  Settings,
  Sliders,
  Workflow,
  X,
} from "lucide-react";
import { ModuleGuideBanner } from "./components/ModuleGuideBanner";
import { PinLoginScreen } from "./components/PinLoginScreen";
import { ErrorState, LoadingSkeleton } from "./components/UiPrimitives";
import { apiFetch } from "./lib/apiClient";
import { SupportedCurrency } from "./lib/formatters";
import {
  resolveHubAndTab,
  UNIFIED_HUBS,
  UnifiedHubId,
} from "./lib/moduleCatalog";
import {
  CompanySummary,
  DatabaseModeInfo,
  IndicatorSummary,
  NavSectionId,
  UserProfile,
  useAppStore,
} from "./store/useAppStore";
import { AiResearchWorkspaceView } from "./views/AiResearchWorkspaceView";
import { AppSettingsView } from "./views/AppSettingsView";
import { DataCenterView } from "./views/DataCenterView";
import { DevelopmentCenterView } from "./views/DevelopmentCenterView";
import { EconomicAnalyticsView } from "./views/EconomicAnalyticsView";
import { ExecutiveOverviewView } from "./views/ExecutiveOverviewView";
import { ForecastingView } from "./views/ForecastingView";
import { LogicalFlowHubView } from "./views/LogicalFlowHubView";
import { MacroSectorViews } from "./views/MacroSectorViews";
import { ReportsAdminView } from "./views/ReportsAdminView";
import { RiskRadarView } from "./views/RiskRadarView";
import { ScenarioImpactView } from "./views/ScenarioImpactView";

const HUB_ICONS: Record<UnifiedHubId, React.ComponentType<{ className?: string }>> = {
  executive_overview: Activity,
  logical_flow: Workflow,
  data_hub: Database,
  macro_hub: Globe,
  analytics_hub: Sliders,
  forecasting_hub: Cpu,
  scenario_impact_hub: Layers,
  risk_radar: AlertTriangle,
  ai_research_hub: Bot,
  governance_hub: Settings,
};

export default function App() {
  const {
    idToken,
    pinStatusLoaded,
    pinEnabled,
    pinIsDefault,
    pinAuthenticated,
    pinAutoLockMinutes,
    pinDatabaseMode,
    uiDensity,
    user,
    companies,
    activeCompanyId,
    activeNav,
    language,
    currency,
    countryFilter,
    periodFilter,
    globalSearch,
    unreadAlertCount,
    syncStatus,
    setUiDensity,
    setPinState,
    lockWorkspace,
    setBootstrap,
    setActiveNav,
    setActiveCompanyId,
    setLanguage,
    setCurrency,
    setCountryFilter,
    setPeriodFilter,
    setGlobalSearch,
    setIndicators,
    setUnreadAlertCount,
  } = useAppStore();

  const [bootLoading, setBootLoading] = useState(false);
  const [bootError, setBootError] = useState<string | null>(null);
  const [pinBootError, setPinBootError] = useState<string | null>(null);
  const [pinLockedUntil, setPinLockedUntil] = useState<number | null>(null);
  const [analytics, setAnalytics] = useState<any>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const mobileMenuTriggerRef = useRef<HTMLButtonElement | null>(null);
  const mobileMenuCloseRef = useRef<HTMLButtonElement | null>(null);
  const mobileDrawerRef = useRef<HTMLElement | null>(null);
  const mobileMenuWasOpen = useRef(false);

  const loadIndicatorsAndAnalytics = async (country = countryFilter) => {
    const qs = country !== "ALL" ? `?country=${encodeURIComponent(country)}` : "";
    const [indRes, analyticsRes] = await Promise.all([
      apiFetch<{ indicators: IndicatorSummary[] }>(`/api/v1/indicators${qs}`),
      apiFetch<any>("/api/v1/analytics/overview"),
    ]);
    setIndicators(indRes.indicators);
    setAnalytics(analyticsRes);
  };

  const loadAlertsCount = async (compId: string | null) => {
    if (!compId) return;
    try {
      const res = await apiFetch<{ alerts: Array<{ isAcknowledged: boolean }> }>(
        `/api/v1/risk/overview?companyId=${compId}`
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
        companies: CompanySummary[];
        activeCompany: CompanySummary | null;
        preferences: { watchlistCodes?: string[] };
      }>("/api/v1/bootstrap");

      setBootstrap({
        user: boot.user,
        companies: boot.companies,
        activeCompany: boot.activeCompany,
        watchlistCodes: boot.preferences?.watchlistCodes ?? [],
      });

      await loadIndicatorsAndAnalytics("ALL");
      await loadAlertsCount(boot.activeCompany?.id ?? null);
    } catch (err) {
      setBootError(err instanceof Error ? err.message : "Gagal menginisialisasi platform.");
    } finally {
      setBootLoading(false);
    }
  };

  const checkPinSecurityStatus = async () => {
    setPinBootError(null);
    try {
      const resp = await fetch("/api/v1/auth/pin/status", {
        credentials: "same-origin",
        headers: idToken ? { "X-Pin-Session": idToken, Authorization: `Bearer ${idToken}` } : undefined,
      });
      if (!resp.ok) {
        throw new Error(`HTTP ${resp.status}`);
      }
      const status = (await resp.json()) as {
        enabled: boolean;
        isDefaultPin: boolean;
        authenticated: boolean;
        autoLockMinutes: number;
        lockedUntil: number | null;
        updatedAt: string;
        databaseMode: DatabaseModeInfo;
      };
      setPinLockedUntil(status.lockedUntil ?? null);
      setPinState({
        loaded: true,
        enabled: status.enabled,
        isDefault: status.isDefaultPin,
        authenticated: status.authenticated,
        autoLockMinutes: status.autoLockMinutes,
        updatedAt: status.updatedAt,
        databaseMode: status.databaseMode,
      });
    } catch (err) {
      setPinBootError(
        err instanceof Error
          ? `Gagal terhubung ke layanan keamanan aplikasi (${err.message}).`
          : "Gagal memeriksa status keamanan aplikasi."
      );
    }
  };

  const handleLockWorkspace = async () => {
    try {
      await fetch("/api/v1/auth/pin/logout", {
        method: "POST",
        credentials: "same-origin",
        headers: idToken ? { "X-Pin-Session": idToken, Authorization: `Bearer ${idToken}` } : undefined,
      });
    } catch {
      // ignore network failure while locking locally
    }
    setAnalytics(null);
    setBootError(null);
    setMobileMenuOpen(false);
    lockWorkspace();
  };

  useEffect(() => {
    void checkPinSecurityStatus();
  }, []);

  useEffect(() => {
    if (!pinStatusLoaded) return;
    if (pinEnabled && !pinAuthenticated) return;
    void initializeAuthenticatedWorkspace();
  }, [pinStatusLoaded, pinEnabled, pinAuthenticated]);

  // Automatic idle lock when PIN auto-lock timeout is enabled
  useEffect(() => {
    if (!pinStatusLoaded || !pinEnabled || !pinAuthenticated || pinAutoLockMinutes <= 0) {
      return;
    }
    const timeoutMs = pinAutoLockMinutes * 60_000;
    let timer = window.setTimeout(() => {
      void handleLockWorkspace();
    }, timeoutMs);

    const resetIdleTimer = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        void handleLockWorkspace();
      }, timeoutMs);
    };

    const events: Array<keyof WindowEventMap> = ["pointerdown", "keydown", "wheel", "touchstart"];
    for (const evt of events) {
      window.addEventListener(evt, resetIdleTimer, { passive: true });
    }
    return () => {
      window.clearTimeout(timer);
      for (const evt of events) {
        window.removeEventListener(evt, resetIdleTimer);
      }
    };
  }, [pinStatusLoaded, pinEnabled, pinAuthenticated, pinAutoLockMinutes]);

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

  const handleCompanyChange = async (newId: string) => {
    setActiveCompanyId(newId);
    try {
      await apiFetch("/api/v1/auth/context", {
        method: "PATCH",
        body: JSON.stringify({ activeCompanyId: newId }),
      });
      await loadAlertsCount(newId);
    } catch {
      // non-fatal
    }
  };

  const handleCountryChange = async (newCountry: string) => {
    setCountryFilter(newCountry);
    await loadIndicatorsAndAnalytics(newCountry);
  };

  const closeMobileMenu = () => {
    setMobileMenuOpen(false);
  };

  const visibleHubs = UNIFIED_HUBS.filter(
    (hub) => !hub.requiredPermission || !user || user.permissions.includes(hub.requiredPermission)
  );

  const { hub: activeHub, subTab: activeSubTab } = resolveHubAndTab(activeNav);

  const renderMainView = () => {
    if (bootLoading && !analytics && activeHub.id !== "logical_flow" && activeSubTab !== "settings") {
      return <LoadingSkeleton rows={8} />;
    }

    switch (activeSubTab) {
      case "executive_overview":
        return (
          <ExecutiveOverviewView
            analytics={analytics}
            loading={bootLoading}
            alertsCount={unreadAlertCount}
            onNavigate={(nav) => setActiveNav(nav)}
          />
        );
      case "logical_flow":
        return <LogicalFlowHubView onNavigate={(nav) => setActiveNav(nav)} />;
      case "data_center":
        return (
          <DataCenterView
            mode="data_center"
            onRefreshIndicators={() => loadIndicatorsAndAnalytics(countryFilter)}
          />
        );
      case "data_sources":
        return (
          <DataCenterView
            mode="data_sources"
            onRefreshIndicators={() => loadIndicatorsAndAnalytics(countryFilter)}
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
            section={activeSubTab}
            seriesByCode={analytics?.seriesByCode ?? {}}
            loading={bootLoading}
          />
        );
      case "forecasting":
        return <ForecastingView mode="forecasting" />;
      case "model_governance":
        return <ForecastingView mode="model_governance" />;
      case "scenarios":
        return <ScenarioImpactView mode="scenarios" />;
      case "financial_impact":
        return <ScenarioImpactView mode="financial_impact" />;
      case "risk_radar":
        return <RiskRadarView onAlertsChanged={() => loadAlertsCount(activeCompanyId)} />;
      case "ai_workspace":
        return <AiResearchWorkspaceView />;
      case "reports":
        return <ReportsAdminView mode="reports" />;
      case "settings":
        return <AppSettingsView onLockNow={handleLockWorkspace} />;
      case "administration":
        return <ReportsAdminView mode="administration" onLockNow={handleLockWorkspace} />;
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
      case "p4_financial_transmission":
        return <EconomicAnalyticsView mode={activeSubTab} />;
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

  if (!pinStatusLoaded) {
    return (
      <main className="login-screen flex min-h-screen items-center justify-center p-6">
        <div className="login-card w-full max-w-md border p-6 text-center">
          <div className="sidebar-brand-mark mx-auto">
            <Activity className="h-5 w-5" aria-hidden="true" />
          </div>
          <h1 className="mt-4 text-base font-bold text-[#F4F7FF]">
            Economic Intelligence OS
          </h1>
          {pinBootError ? (
            <div className="mt-4 text-left">
              <ErrorState
                message={pinBootError}
                onRetry={() => void checkPinSecurityStatus()}
              />
            </div>
          ) : (
            <p className="mt-2 text-xs text-[#94A3B8]">
              {language === "en"
                ? "Initializing security module & local database..."
                : "Menyiapkan modul keamanan & database lokal..."}
            </p>
          )}
        </div>
      </main>
    );
  }

  if (pinEnabled && !pinAuthenticated) {
    return (
      <PinLoginScreen
        isDefaultPin={pinIsDefault}
        initialLockedUntil={pinLockedUntil}
        databaseMode={pinDatabaseMode}
        language={language}
        onSuccess={(payload) => {
          setPinLockedUntil(null);
          setPinState({
            loaded: true,
            enabled: payload.enabled,
            isDefault: payload.isDefaultPin,
            authenticated: true,
            autoLockMinutes: payload.autoLockMinutes,
            updatedAt: payload.updatedAt,
            databaseMode: payload.databaseMode,
            token: payload.token,
          });
        }}
      />
    );
  }

  const renderSidebarNavItems = (onItemChosen?: () => void) =>
    visibleHubs.map((hub, idx) => {
      const Icon = HUB_ICONS[hub.id] ?? Compass;
      const active = activeHub.id === hub.id;
      const groupLabel = language === "en" ? hub.groupEn : hub.groupId;
      const prevGroup =
        idx > 0
          ? language === "en"
            ? visibleHubs[idx - 1].groupEn
            : visibleHubs[idx - 1].groupId
          : null;
      const showHeader = groupLabel !== prevGroup;
      const subCount = hub.subModules.length;

      return (
        <div key={hub.id}>
          {showHeader && (
            <div
              className={`px-3 text-[10px] font-semibold tracking-wider text-[#848E9C] ${
                idx > 0 ? "mt-3.5 border-t border-[#2B3139] pt-3" : ""
              } mb-1.5`}
            >
              {groupLabel}
            </div>
          )}
          <button
            type="button"
            onClick={() => {
              setActiveNav(hub.id);
              onItemChosen?.();
            }}
            aria-current={active ? "page" : undefined}
            title={language === "en" ? hub.shortDescEn : hub.shortDescId}
            className={`group flex w-full items-center justify-between gap-2 rounded-md px-3 py-2 text-left text-xs font-medium transition-colors ${
              active
                ? "font-semibold text-white"
                : "text-[#929AA5] hover:bg-[#1E2329] hover:text-white"
            }`}
          >
            <span className="flex min-w-0 items-center gap-2.5">
              <Icon
                className={`h-4 w-4 shrink-0 ${
                  active ? "text-[#FCD535]" : "text-[#848E9C] group-hover:text-[#EAECEF]"
                }`}
              />
              <span className="truncate">
                {language === "en" ? hub.titleEn : hub.titleId}
              </span>
            </span>
            {subCount > 1 && (
              <span
                className={`font-mono-tabular shrink-0 rounded-[4px] px-1.5 py-0.5 text-[10px] font-bold ${
                  active
                    ? "bg-[#FCD535] text-[#181A20]"
                    : "bg-[#1E2329] text-[#848E9C]"
                }`}
              >
                {subCount}
              </span>
            )}
            {hub.id === "risk_radar" && unreadAlertCount > 0 && (
              <span className="font-mono-tabular shrink-0 rounded-[4px] bg-[#F6465D] px-1.5 py-0.5 text-[10px] font-bold text-white">
                {unreadAlertCount}
              </span>
            )}
          </button>
        </div>
      );
    });

  return (
    <div
      data-density={uiDensity}
      className="app-shell flex min-h-screen bg-[#0B0E11] text-[#EAECEF]"
    >
      {/* Institutional Desktop Sidebar (10 Unified Zero-Duplicate Hubs) */}
      <aside
        inert={mobileMenuOpen}
        className="desktop-sidebar hidden w-64 shrink-0 flex-col border-r lg:flex"
      >
        <div className="sidebar-brand flex items-center gap-3 border-b px-4 py-3.5">
          <div className="sidebar-brand-mark">
            <Activity className="h-5 w-5 stroke-[2.25]" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-bold tracking-tight text-white">
              Economic Intelligence OS
            </div>
            <div className="font-mono-tabular mt-0.5 text-[10px] font-semibold tracking-wider text-[#FCD535]">
              BINANCE TERMINAL · v2.2
            </div>
          </div>
        </div>

        <nav
          aria-label="Primary navigation"
          className="sidebar-nav flex-1 space-y-0.5 overflow-y-auto px-2.5 py-3"
        >
          {renderSidebarNavItems()}
        </nav>

        <div className="sidebar-footer border-t px-4 py-3 text-[11px] text-[#848E9C]">
          <div className="truncate font-semibold text-[#EAECEF]">{user?.email}</div>
          <div className="mt-1 flex items-center justify-between gap-2">
            <span className="truncate">{user?.role}</span>
            <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold text-[#0ECB81]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#0ECB81]" aria-hidden="true" />
              {syncStatus === "online" ? "Tersinkron" : syncStatus}
            </span>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileMenuOpen && (
        <div
          className="mobile-drawer fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Main navigation"
        >
          <button
            type="button"
            className="mobile-backdrop fixed inset-0 bg-black/75"
            onClick={closeMobileMenu}
            aria-label="Close navigation"
          />
          <aside
            ref={mobileDrawerRef}
            className="mobile-drawer-panel relative z-10 flex w-72 flex-col border-r border-[#2B3139]"
          >
            <div className="mobile-drawer-header flex items-center justify-between border-b border-[#2B3139] bg-[#0B0E11] px-4 py-4">
              <span className="text-sm font-bold text-white">Economic Intelligence OS</span>
              <button
                ref={mobileMenuCloseRef}
                type="button"
                className="mobile-drawer-close"
                onClick={closeMobileMenu}
                aria-label="Close navigation"
              >
                <X className="h-4 w-4 text-[#929AA5]" />
              </button>
            </div>
            <nav
              id="mobile-primary-navigation"
              aria-label="Primary navigation"
              className="flex-1 space-y-0.5 overflow-y-auto p-3"
            >
              {renderSidebarNavItems(closeMobileMenu)}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div inert={mobileMenuOpen} className="flex min-w-0 flex-1 flex-col">
        {/* Institutional Top Workspace Control Bar ({component.top-nav-dark}) */}
        <header className="app-topbar sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 border-b px-4 py-2.5">
          <div className="app-search-row flex items-center gap-3">
            <button
              type="button"
              ref={mobileMenuTriggerRef}
              onClick={() => setMobileMenuOpen(true)}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-primary-navigation"
              className="rounded-md border border-[#2B3139] bg-[#1E2329] p-1.5 text-[#929AA5] lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </button>

            <div className="app-search-field relative">
              <Search className="pointer-events-none absolute left-3 top-3 h-3.5 w-3.5 text-[#848E9C]" />
              <input
                type="text"
                aria-label={language === "en" ? "Search indicators" : "Cari indikator"}
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") setActiveNav("data_center");
                }}
                placeholder={
                  language === "en"
                    ? "Search indicators (CPI, BI Rate, USD/IDR)..."
                    : "Cari indikator (CPI, BI Rate, USD/IDR)..."
                }
                className="w-48 rounded-lg border border-[#2B3139] py-1.5 pl-8 pr-3 text-xs text-white placeholder-[#848E9C] outline-none focus:border-[#FCD535] sm:w-64"
              />
            </div>
          </div>

          <div className="workspace-controls flex flex-wrap items-center gap-2">
            {/* Company Selector */}
            <select
              value={activeCompanyId ?? ""}
              onChange={(e) => handleCompanyChange(e.target.value)}
              aria-label="Company Selector"
              className="max-w-[190px] truncate rounded-md border px-2.5 py-1.5 text-xs font-medium text-[#EAECEF] outline-none focus:border-[#FCD535]"
            >
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            {/* Country Selector */}
            <select
              value={countryFilter}
              onChange={(e) => handleCountryChange(e.target.value)}
              aria-label="Country Selector"
              className="rounded-md border px-2 py-1.5 text-xs font-medium text-[#EAECEF]"
            >
              <option value="ALL">IDN + Global</option>
              <option value="IDN">Indonesia</option>
              <option value="USA">USA</option>
              <option value="CHN">China</option>
              <option value="GLB">Global</option>
            </select>

            {/* Currency Selector */}
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value as SupportedCurrency)}
              aria-label="Currency Selector"
              className="font-mono-tabular rounded-md border px-2 py-1.5 text-xs font-semibold text-[#FCD535]"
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
              className="font-mono-tabular rounded-md border px-2 py-1.5 text-xs font-semibold text-[#EAECEF]"
            >
              <option value="6M">6M</option>
              <option value="12M">12M</option>
              <option value="24M">24M</option>
            </select>

            {/* UI Density Token Toggle */}
            <button
              type="button"
              onClick={() => setUiDensity(uiDensity === "comfortable" ? "compact" : "comfortable")}
              aria-pressed={uiDensity === "compact"}
              aria-label={
                uiDensity === "compact"
                  ? "Beralih ke tampilan nyaman"
                  : "Beralih ke tampilan terminal padat"
              }
              title={
                uiDensity === "compact"
                  ? "Mode Terminal Padat (klik untuk Nyaman)"
                  : "Mode Nyaman (klik untuk Terminal Padat)"
              }
              className={`rounded-md border px-2.5 py-1.5 text-xs transition-colors ${
                uiDensity === "compact"
                  ? "border-[#FCD535] text-[#FCD535]"
                  : "text-[#929AA5] hover:text-white"
              }`}
            >
              <Rows3 className="h-4 w-4" />
            </button>

            {/* Language Toggle */}
            <button
              type="button"
              onClick={() => setLanguage(language === "id" ? "en" : "id")}
              aria-label={language === "id" ? "Switch to English" : "Ganti ke Bahasa Indonesia"}
              className="font-mono-tabular rounded-md border px-2.5 py-1.5 text-xs font-semibold text-[#EAECEF] hover:text-white"
            >
              {language.toUpperCase()}
            </button>

            {/* Notification Bell */}
            <button
              type="button"
              onClick={() => setActiveNav("risk_radar")}
              aria-label={`Peringatan Risiko Ekonomi${unreadAlertCount > 0 ? `, ${unreadAlertCount} belum dibaca` : ""}`}
              className="relative rounded-md border px-2.5 py-1.5 text-[#929AA5] hover:text-white"
              title="Peringatan Risiko Ekonomi"
            >
              <Bell className="h-4 w-4" />
              {unreadAlertCount > 0 && (
                <span className="font-mono-tabular absolute -right-1 -top-1 rounded-[4px] bg-[#F6465D] px-1 text-[9px] font-bold text-white">
                  {unreadAlertCount}
                </span>
              )}
            </button>

            {/* PIN Settings Shortcut */}
            <button
              type="button"
              onClick={() => setActiveNav("settings")}
              aria-label={language === "en" ? "PIN & Application Settings" : "Pengaturan PIN & Aplikasi"}
              title={language === "en" ? "PIN & Application Settings" : "Pengaturan PIN & Aplikasi"}
              className={`rounded-md border px-2.5 py-1.5 text-xs transition-colors ${
                activeSubTab === "settings"
                  ? "border-[#FCD535] text-[#FCD535]"
                  : "text-[#929AA5] hover:text-white"
              }`}
            >
              <KeyRound className="h-4 w-4" />
            </button>

            {/* Lock Application Button */}
            {pinEnabled && (
              <button
                type="button"
                onClick={() => void handleLockWorkspace()}
                aria-label={language === "en" ? "Lock Application" : "Kunci Aplikasi"}
                title={language === "en" ? "Lock Application" : "Kunci Aplikasi"}
                className="rounded-md border px-2.5 py-1.5 text-xs text-[#929AA5] hover:border-[#F6465D] hover:text-[#F6465D]"
              >
                <Lock className="h-4 w-4" />
              </button>
            )}
          </div>
        </header>

        <main className="app-content mx-auto w-full max-w-[1600px] flex-1 p-4 sm:p-6">
          {bootError && (
            <div className="mb-4">
              <ErrorState
                message={bootError}
                onRetry={() => void initializeAuthenticatedWorkspace()}
              />
            </div>
          )}

          {/* Contextual Persuasive Module Info + Single-Row Consolidated Sub-Module Tabs */}
          {activeHub.id !== "logical_flow" && (
            <ModuleGuideBanner
              hub={activeHub}
              activeSubTab={activeSubTab}
              language={language}
              onSelectSubTab={(sub) => setActiveNav(sub)}
              onNavigateHub={(hubId) => setActiveNav(hubId)}
            />
          )}

          {renderMainView()}
        </main>

        {/* Terminal Status Footer Band */}
        <footer className="border-t border-[#2B3139] bg-[#12161C] px-4 py-2.5 text-[11px] text-[#848E9C] sm:px-6">
          <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-mono-tabular font-semibold text-[#FCD535]">
                GL DATA ARE SAFU · READ-ONLY ISOLATION
              </span>
              <span aria-hidden="true" className="text-[#2B3139]">|</span>
              <span>DESIGN.md: Binance Financial Terminal</span>
            </div>
            <div className="font-mono-tabular text-[#929AA5]">
              Offline Fonts (Inter + IBM Plex Mono) · Standar Nominal Rp Bertitik
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
