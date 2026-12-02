import { useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Bell,
  BookOpen,
  Bot,
  Briefcase,
  Building2,
  Calculator,
  Coins,
  Compass,
  Cpu,
  Database,
  DollarSign,
  FileSpreadsheet,
  GitBranch,
  Globe,
  Layers,
  LogOut,
  Menu,
  Percent,
  Search,
  Settings,
  ShieldCheck,
  Sliders,
  Terminal,
  TrendingUp,
  Users,
  X,
  Zap,
} from "lucide-react";
import { ErrorState, LoadingSkeleton } from "./components/UiPrimitives";
import { apiFetch } from "./lib/apiClient";
import { auth, signInWithGoogle, signOutUser } from "./lib/firebase";
import { SupportedCurrency } from "./lib/formatters";
import {
  flushOfflineQueue,
  getPendingQueueCount,
  syncIncrementalFromServer,
} from "./lib/localIndex";
import { Permission } from "./lib/rbac";
import {
  CompanySummary,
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
import { MacroSectorViews } from "./views/MacroSectorViews";
import { ReportsAdminView } from "./views/ReportsAdminView";
import { RiskRadarView } from "./views/RiskRadarView";
import { ScenarioImpactView } from "./views/ScenarioImpactView";
import { EconomicAnalyticsView } from "./views/EconomicAnalyticsView";

interface NavItem {
  id: NavSectionId;
  section: string;
  labelId: string;
  labelEn: string;
  icon: React.ComponentType<{ className?: string }>;
  requiredPermission?: Permission;
}

const NAV_ITEMS: NavItem[] = [
  { id: "executive_overview", section: "CORE & MACRO INTELLIGENCE", labelId: "Executive Overview", labelEn: "Executive Overview", icon: Activity },
  { id: "data_center", section: "CORE & MACRO INTELLIGENCE", labelId: "Economic Data Center", labelEn: "Economic Data Center", icon: Database },
  { id: "inflation", section: "CORE & MACRO INTELLIGENCE", labelId: "Inflation & Purchasing Power", labelEn: "Inflation & Purchasing Power", icon: TrendingUp },
  { id: "interest_rates", section: "CORE & MACRO INTELLIGENCE", labelId: "Interest Rate Intelligence", labelEn: "Interest Rate Intelligence", icon: Percent },
  { id: "fx_intelligence", section: "CORE & MACRO INTELLIGENCE", labelId: "FX Intelligence", labelEn: "FX Intelligence", icon: DollarSign },
  { id: "commodities", section: "CORE & MACRO INTELLIGENCE", labelId: "Commodity & Energy", labelEn: "Commodity & Energy", icon: Coins },
  { id: "gdp_growth", section: "CORE & MACRO INTELLIGENCE", labelId: "GDP & Growth", labelEn: "GDP & Growth", icon: BarChart3 },
  { id: "labor", section: "CORE & MACRO INTELLIGENCE", labelId: "Labor Intelligence", labelEn: "Labor Intelligence", icon: Users },
  { id: "industry", section: "CORE & MACRO INTELLIGENCE", labelId: "Industry Intelligence", labelEn: "Industry Intelligence", icon: Building2 },
  { id: "global_macro", section: "CORE & MACRO INTELLIGENCE", labelId: "Global Economic Intelligence", labelEn: "Global Economic Intelligence", icon: Globe },
  { id: "analytics_overview", section: "ECONOMIC ANALYTICS", labelId: "Analytics Overview", labelEn: "Analytics Overview", icon: Compass },
  { id: "p4_indicator_calc", section: "ECONOMIC ANALYTICS", labelId: "Indicator Calculation", labelEn: "Indicator Calculation", icon: Calculator },
  { id: "p4_correlation", section: "ECONOMIC ANALYTICS", labelId: "Correlation Analysis", labelEn: "Correlation Analysis", icon: GitBranch },
  { id: "p4_statistics", section: "ECONOMIC ANALYTICS", labelId: "Statistical Analysis", labelEn: "Statistical Analysis", icon: BarChart3 },
  { id: "p4_cycle", section: "ECONOMIC ANALYTICS", labelId: "Economic Cycle", labelEn: "Economic Cycle", icon: Activity },
  { id: "p4_regime", section: "ECONOMIC ANALYTICS", labelId: "Regime Detection", labelEn: "Regime Detection", icon: Layers },
  { id: "p4_event_study", section: "ECONOMIC ANALYTICS", labelId: "Event Study", labelEn: "Event Study", icon: Zap },
  { id: "p4_country_compare", section: "ECONOMIC ANALYTICS", labelId: "Country Comparison", labelEn: "Country Comparison", icon: Globe },
  { id: "p4_industry_research", section: "ECONOMIC ANALYTICS", labelId: "Industry Research", labelEn: "Industry Research", icon: Building2 },
  { id: "p4_research_workspace", section: "ECONOMIC ANALYTICS", labelId: "Research Workspace", labelEn: "Research Workspace", icon: BookOpen },
  { id: "p4_custom_indicator", section: "ECONOMIC ANALYTICS", labelId: "Custom Indicator Builder", labelEn: "Custom Indicator Builder", icon: Sliders },
  { id: "p4_narrative", section: "ECONOMIC ANALYTICS", labelId: "Narrative Intelligence", labelEn: "Narrative Intelligence", icon: Bot },
  { id: "p4_financial_transmission", section: "ECONOMIC ANALYTICS", labelId: "Financial Transmission", labelEn: "Financial Transmission", icon: Briefcase },
  { id: "forecasting", section: "FORECASTING, RISK & AI", labelId: "Forecasting & Nowcasting", labelEn: "Forecasting & Nowcasting", icon: Cpu, requiredPermission: "run_forecast" },
  { id: "scenarios", section: "FORECASTING, RISK & AI", labelId: "Scenario & Stress Testing", labelEn: "Scenario & Stress Testing", icon: Layers, requiredPermission: "manage_scenarios" },
  { id: "financial_impact", section: "FORECASTING, RISK & AI", labelId: "Financial Impact Engine", labelEn: "Financial Impact Engine", icon: Briefcase, requiredPermission: "run_financial_impact" },
  { id: "risk_radar", section: "FORECASTING, RISK & AI", labelId: "Economic Risk Radar", labelEn: "Economic Risk Radar", icon: AlertTriangle },
  { id: "ai_workspace", section: "FORECASTING, RISK & AI", labelId: "AI Research Workspace", labelEn: "AI Research Workspace", icon: Bot, requiredPermission: "run_ai_agent" },
  { id: "reports", section: "GOVERNANCE & ADMIN", labelId: "Reports & Publications", labelEn: "Reports & Publications", icon: FileSpreadsheet, requiredPermission: "generate_reports" },
  { id: "model_governance", section: "GOVERNANCE & ADMIN", labelId: "Model Governance", labelEn: "Model Governance", icon: ShieldCheck },
  { id: "data_sources", section: "GOVERNANCE & ADMIN", labelId: "Data Sources", labelEn: "Data Sources", icon: Database },
  { id: "administration", section: "GOVERNANCE & ADMIN", labelId: "Administration", labelEn: "Administration", icon: Settings, requiredPermission: "manage_admin" },
  { id: "development_center", section: "GOVERNANCE & ADMIN", labelId: "Development Center", labelEn: "Development Center", icon: Terminal },
];

export default function App() {
  const {
    idToken,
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
    setIdToken,
    setBootstrap,
    setActiveNav,
    setActiveCompanyId,
    setLanguage,
    setCurrency,
    setCountryFilter,
    setPeriodFilter,
    setGlobalSearch,
    setIndicators,
    setSyncMeta,
    setUnreadAlertCount,
    resetSession,
  } = useAppStore();

  const [authChecking, setAuthChecking] = useState(true);
  const [signingIn, setSigningIn] = useState(false);
  const [bootLoading, setBootLoading] = useState(false);
  const [bootError, setBootError] = useState<string | null>(null);
  const [analytics, setAnalytics] = useState<any>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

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

  const initializeAuthenticatedWorkspace = async (token: string) => {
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

      // Background local IndexedDB incremental sync
      setSyncMeta({ status: "syncing" });
      await flushOfflineQueue(token).catch(() => null);
      await syncIncrementalFromServer(token)
        .then(async () => {
          const pending = await getPendingQueueCount();
          setSyncMeta({
            status: "online",
            pendingCount: pending,
            lastSyncedAt: new Date().toISOString(),
          });
        })
        .catch(() => setSyncMeta({ status: "failed" }));
    } catch (err) {
      setBootError(err instanceof Error ? err.message : "Gagal menginisialisasi platform.");
    } finally {
      setBootLoading(false);
    }
  };

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        resetSession();
        setAuthChecking(false);
        return;
      }
      try {
        const token = await fbUser.getIdToken();
        setIdToken(token);
        setAuthChecking(false);
        await initializeAuthenticatedWorkspace(token);
      } catch (err) {
        setBootError(err instanceof Error ? err.message : "Gagal memverifikasi sesi.");
        setAuthChecking(false);
      }
    });

    const handleOnline = async () => {
      const token = useAppStore.getState().idToken;
      if (!token) return;
      setSyncMeta({ status: "syncing" });
      await flushOfflineQueue(token).catch(() => null);
      await syncIncrementalFromServer(token)
        .then(async () => {
          const pending = await getPendingQueueCount();
          setSyncMeta({ status: "online", pendingCount: pending, lastSyncedAt: new Date().toISOString() });
        })
        .catch(() => setSyncMeta({ status: "failed" }));
    };
    const handleOffline = () => setSyncMeta({ status: "offline" });

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      unsub();
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  const handleGoogleLogin = async () => {
    setSigningIn(true);
    setBootError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setBootError(err instanceof Error ? err.message : "Login Google dibatalkan atau gagal.");
    } finally {
      setSigningIn(false);
    }
  };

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

  if (authChecking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#080D17] p-6">
        <div className="w-full max-w-md space-y-4">
          <LoadingSkeleton rows={3} />
        </div>
      </div>
    );
  }

  if (!idToken) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#080D17] px-6 py-12">
        <div className="w-full max-w-xl rounded-lg border border-[#273449] bg-[#111827] p-8">
          <div className="text-xs font-medium text-[#22C9A0]">
            Institutional Macroeconomic Terminal · Indonesia & Global
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#F2F5FC]">
            Economic Intelligence & Macro Analysis OS
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#929EB3]">
            Platform intelijen makroekonomi enterprise untuk analisis inflasi, suku bunga, kurs USD/IDR, komoditas, forecasting ekonometrika, stress testing Monte Carlo, dampak finansial korporasi, dan orkestrasi 12-Agent AI.
          </p>

          <div className="mt-6 grid grid-cols-2 gap-3 border-y border-[#273449] py-4 text-xs text-[#929EB3]">
            <div>12 Modul Makro & Finansial Terintegrasi</div>
            <div>Walk-Forward Forecasting (ARIMA/VAR/Ensemble)</div>
            <div>Monte Carlo & Macro-to-P&L Reconciliation</div>
            <div>PostgreSQL Cloud SQL + Local IndexedDB Sync</div>
          </div>

          {bootError && (
            <div className="mt-4">
              <ErrorState message={bootError} />
            </div>
          )}

          <button
            type="button"
            disabled={signingIn}
            onClick={handleGoogleLogin}
            className="mt-6 w-full rounded-md bg-[#6578FF] px-5 py-3 text-sm font-semibold text-[#F2F5FC] transition-colors hover:bg-[#5366ee] disabled:opacity-50"
          >
            {signingIn ? "Menghubungkan Sesi..." : "Masuk dengan Akun Google Enterprise"}
          </button>
        </div>
      </div>
    );
  }

  const visibleNavItems = NAV_ITEMS.filter(
    (item) => !item.requiredPermission || user?.permissions.includes(item.requiredPermission)
  );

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
            section={activeNav}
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
      case "p4_financial_transmission":
        return <EconomicAnalyticsView mode={activeNav} />;
      default:
        return null;
    }
  };

  return (
    <div className="flex min-h-screen bg-[#080D17] text-[#F2F5FC]">
      {/* Desktop Sidebar (260px) */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-[#273449] bg-[#111827] lg:flex">
        <div className="border-b border-[#273449] px-4 py-4">
          <div className="text-sm font-bold tracking-tight text-[#F2F5FC]">
            Economic Intelligence OS
          </div>
          <div className="mt-0.5 text-[11px] text-[#929EB3]">
            Indonesia & Global Terminal
          </div>
        </div>

        <nav className="flex-1 space-y-0.5 overflow-y-auto px-2.5 py-3">
          {visibleNavItems.map((item, idx) => {
            const Icon = item.icon;
            const active = activeNav === item.id;
            const prevSection = idx > 0 ? visibleNavItems[idx - 1].section : null;
            const showHeader = item.section !== prevSection;
            return (
              <div key={item.id}>
                {showHeader && (
                  <div className={`px-3 text-[10px] font-semibold tracking-wider text-[#6578FF] ${idx > 0 ? "mt-3 pt-2 border-t border-[#273449]" : ""} mb-1`}>
                    {item.section}
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => setActiveNav(item.id)}
                  className={`flex w-full items-center gap-2.5 rounded-md px-3 py-1.5 text-left text-xs font-medium transition-colors ${
                    active
                      ? "bg-[#192235] text-[#F2F5FC] ring-1 ring-[#6578FF]/60"
                      : "text-[#929EB3] hover:bg-[#192235]/60 hover:text-[#F2F5FC]"
                  }`}
                >
                  <Icon className={`h-3.5 w-3.5 shrink-0 ${active ? "text-[#6578FF]" : "text-[#929EB3]"}`} />
                  <span className="truncate">{language === "en" ? item.labelEn : item.labelId}</span>
                </button>
              </div>
            );
          })}
        </nav>

        <div className="border-t border-[#273449] px-4 py-3 text-[11px] text-[#929EB3]">
          <div className="truncate font-medium text-[#F2F5FC]">{user?.email}</div>
          <div className="mt-0.5 flex items-center justify-between">
            <span>{user?.role}</span>
            <span>{syncStatus === "online" ? "Tersinkron" : syncStatus}</span>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/70" onClick={() => setMobileMenuOpen(false)} />
          <aside className="relative z-10 flex w-72 flex-col border-r border-[#273449] bg-[#111827]">
            <div className="flex items-center justify-between border-b border-[#273449] px-4 py-4">
              <span className="text-sm font-bold text-[#F2F5FC]">Economic Intelligence OS</span>
              <button type="button" onClick={() => setMobileMenuOpen(false)}>
                <X className="h-4 w-4 text-[#929EB3]" />
              </button>
            </div>
            <nav className="flex-1 space-y-0.5 overflow-y-auto p-3">
              {visibleNavItems.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveNav(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`flex w-full items-center gap-2.5 rounded px-3 py-2 text-left text-xs ${
                      activeNav === item.id
                        ? "bg-[#192235] text-[#F2F5FC]"
                        : "text-[#929EB3] hover:bg-[#192235]/60"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{language === "en" ? item.labelEn : item.labelId}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Workspace Control Bar */}
        <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 border-b border-[#273449] bg-[#080D17]/95 px-4 py-3 backdrop-blur">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded border border-[#273449] p-1.5 text-[#929EB3] lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </button>

            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[#929EB3]" />
              <input
                type="text"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") setActiveNav("data_center");
                }}
                placeholder="Cari indikator (CPI, BI Rate, USD/IDR)..."
                className="w-48 rounded border border-[#273449] bg-[#111827] py-1.5 pl-8 pr-3 text-xs text-[#F2F5FC] placeholder-[#929EB3] outline-none focus:border-[#6578FF] sm:w-64"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Company Selector */}
            <select
              value={activeCompanyId ?? ""}
              onChange={(e) => handleCompanyChange(e.target.value)}
              aria-label="Company Selector"
              className="max-w-[190px] truncate rounded border border-[#273449] bg-[#111827] px-2.5 py-1.5 text-xs text-[#F2F5FC] outline-none focus:border-[#6578FF]"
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
              className="rounded border border-[#273449] bg-[#111827] px-2 py-1.5 text-xs text-[#F2F5FC]"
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
              className="font-mono-tabular rounded border border-[#273449] bg-[#111827] px-2 py-1.5 text-xs text-[#F2F5FC]"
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
              className="font-mono-tabular rounded border border-[#273449] bg-[#111827] px-2 py-1.5 text-xs text-[#F2F5FC]"
            >
              <option value="6M">6M</option>
              <option value="12M">12M</option>
              <option value="24M">24M</option>
            </select>

            {/* Language Toggle */}
            <button
              type="button"
              onClick={() => setLanguage(language === "id" ? "en" : "id")}
              className="rounded border border-[#273449] bg-[#111827] px-2.5 py-1.5 text-xs font-medium text-[#929EB3] hover:text-[#F2F5FC]"
            >
              {language.toUpperCase()}
            </button>

            {/* Notification Bell */}
            <button
              type="button"
              onClick={() => setActiveNav("risk_radar")}
              className="relative rounded border border-[#273449] bg-[#111827] p-1.5 text-[#929EB3] hover:text-[#F2F5FC]"
              title="Peringatan Risiko Ekonomi"
            >
              <Bell className="h-4 w-4" />
              {unreadAlertCount > 0 && (
                <span className="font-mono-tabular absolute -right-1 -top-1 rounded bg-[#F15B68] px-1 text-[9px] font-bold text-white">
                  {unreadAlertCount}
                </span>
              )}
            </button>

            {/* Sign Out */}
            <button
              type="button"
              onClick={() => signOutUser()}
              className="rounded border border-[#273449] bg-[#111827] p-1.5 text-[#929EB3] hover:text-[#F15B68]"
              title="Keluar Sesi"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 sm:p-6">
          {bootError && (
            <div className="mb-4">
              <ErrorState
                message={bootError}
                onRetry={() => idToken && initializeAuthenticatedWorkspace(idToken)}
              />
            </div>
          )}
          {renderMainView()}
        </main>
      </div>
    </div>
  );
}
