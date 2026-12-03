import { useEffect, useRef, useState } from "react";
import { onAuthStateChanged, signInWithCustomToken } from "firebase/auth";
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
  KeyRound,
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
import {
  auth,
  getPinAuthErrorMessage,
  saveAccountPin,
  signInWithGoogle,
  signInWithPin,
  signOutUser,
} from "./lib/firebase";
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
  const [pinSigningIn, setPinSigningIn] = useState(false);
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPin, setLoginPin] = useState("");
  const [pinFormOpen, setPinFormOpen] = useState(false);
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [pinSaving, setPinSaving] = useState(false);
  const [pinError, setPinError] = useState<string | null>(null);
  const [bootLoading, setBootLoading] = useState(false);
  const [bootError, setBootError] = useState<string | null>(null);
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

  const handlePinLogin = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPinSigningIn(true);
    setBootError(null);
    try {
      await signInWithPin(loginEmail, loginPin);
      setLoginPin("");
    } catch (err) {
      setBootError(getPinAuthErrorMessage(err, "sign-in"));
    } finally {
      setPinSigningIn(false);
    }
  };

  const handleManagePin = async () => {
    setPinError(null);
    try {
      const currentUser = auth.currentUser;
      if (!currentUser?.providerData.some((provider) => provider.providerId === "google.com")) {
        const credential = await signInWithGoogle();
        const token = await credential.user.getIdToken();
        setIdToken(token);
      }
      setPinFormOpen(true);
    } catch (err) {
      setPinError(err instanceof Error ? err.message : "Google verification was cancelled or failed.");
    }
  };

  const handleSavePin = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPinError(null);
    if (newPin !== confirmPin) {
      setPinError("The PIN entries do not match.");
      return;
    }

    setPinSaving(true);
    try {
      const updatedUser = await saveAccountPin(newPin);
      setIdToken(await updatedUser.getIdToken(true));
      setNewPin("");
      setConfirmPin("");
      setPinFormOpen(false);
    } catch (err) {
      setPinError(err instanceof Error ? err.message : "Unable to save PIN.");
    } finally {
      setPinSaving(false);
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

  const closeMobileMenu = () => {
    setMobileMenuOpen(false);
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
      <div className="login-screen flex min-h-screen items-center justify-center px-6 py-12">
        <div className="login-card w-full max-w-xl rounded-lg border border-[#273449] bg-[#111827] p-6 sm:p-8">
          <div className="login-eyebrow text-xs font-medium text-[#22C9A0]">
            Institutional Macroeconomic Terminal · Indonesia & Global
          </div>
          <h1 className="login-title mt-2 font-bold tracking-tight text-[#F2F5FC]">
            Economic Intelligence & Macro Analysis OS
          </h1>
          <p className="login-copy mt-3 text-sm leading-relaxed text-[#929EB3]">
            Platform intelijen makroekonomi enterprise untuk analisis inflasi, suku bunga, kurs USD/IDR, komoditas, forecasting ekonometrika, stress testing Monte Carlo, dampak finansial korporasi, dan orkestrasi 12-Agent AI.
          </p>

          {bootError && (
            <p id="login-error" className="login-error mt-5" role="status" aria-live="polite">
              {bootError}
            </p>
          )}

          <form className="login-form mt-6" onSubmit={handlePinLogin} aria-labelledby="login-form-title">
            <h2 id="login-form-title" className="text-sm font-semibold text-[#F2F5FC]">
              Sign in with your account PIN
            </h2>
            <div className="login-field">
              <label htmlFor="login-email">Account email</label>
              <input
                id="login-email"
                name="email"
                type="email"
                autoComplete="username"
                spellCheck={false}
                required
                value={loginEmail}
                onChange={(event) => setLoginEmail(event.target.value)}
              />
            </div>
            <div className="login-field">
              <label htmlFor="login-pin">8-digit PIN</label>
              <input
                id="login-pin"
                name="pin"
                type="password"
                inputMode="numeric"
                pattern="[0-9]{8}"
                autoComplete="current-password"
                maxLength={8}
                minLength={8}
                required
                value={loginPin}
                onChange={(event) => setLoginPin(event.target.value)}
                aria-describedby="login-pin-help"
              />
              <p id="login-pin-help" className="login-field-help">
                Use the PIN you created after verifying your Google account. Repeated failures may temporarily block sign-in.
              </p>
            </div>
            <button type="submit" disabled={pinSigningIn} className="login-submit w-full">
              {pinSigningIn ? "Verifying..." : "Sign in"}
            </button>
          </form>

          <div className="login-divider"><span>or</span></div>
          <button
            type="button"
            disabled={signingIn}
            onClick={handleGoogleLogin}
            className="login-google w-full"
          >
            {signingIn ? "Connecting..." : "Continue with Google"}
          </button>
          <p className="mt-2 text-center text-xs text-[#A4AFC4]">
            First time or forgot your PIN? Sign in with Google, then choose Manage PIN.
          </p>

          <div className="login-feature-grid mt-6 grid grid-cols-2 gap-3 text-xs text-[#929EB3]">
            <div>12 Modul Makro & Finansial Terintegrasi</div>
            <div>Walk-Forward Forecasting (ARIMA/VAR/Ensemble)</div>
            <div>Monte Carlo & Macro-to-P&L Reconciliation</div>
            <div>PostgreSQL Cloud SQL + Local IndexedDB Sync</div>
          </div>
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
    <div className="app-shell flex min-h-screen bg-[#080D17] text-[#F2F5FC]">
      {/* Desktop Sidebar (260px) */}
      <aside inert={mobileMenuOpen} className="desktop-sidebar hidden w-60 shrink-0 flex-col border-r border-[#273449] bg-[#111827] lg:flex">
        <div className="sidebar-brand flex items-center gap-3 border-b border-[#273449] px-4 py-4">
          <div className="sidebar-brand-mark">
            <Activity className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-bold tracking-tight text-[#F2F5FC]">
              Economic Intelligence OS
            </div>
            <div className="mt-0.5 text-[11px] text-[#929EB3]">
              Indonesia & Global Terminal
            </div>
          </div>
        </div>

        <nav aria-label="Primary navigation" className="sidebar-nav flex-1 space-y-0.5 overflow-y-auto px-2.5 py-3">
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
                  aria-current={active ? "page" : undefined}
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

        <div className="sidebar-footer border-t border-[#273449] px-4 py-3 text-[11px] text-[#929EB3]">
          <div className="truncate font-medium text-[#F2F5FC]">{user?.email}</div>
          <div className="mt-0.5 flex items-center justify-between">
            <span>{user?.role}</span>
            <span>{syncStatus === "online" ? "Tersinkron" : syncStatus}</span>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileMenuOpen && (
        <div className="mobile-drawer fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true" aria-label="Main navigation">
          <button type="button" className="mobile-backdrop fixed inset-0 bg-black/70" onClick={closeMobileMenu} aria-label="Close navigation" />
          <aside ref={mobileDrawerRef} className="mobile-drawer-panel relative z-10 flex w-72 flex-col border-r border-[#273449] bg-[#111827]">
            <div className="mobile-drawer-header flex items-center justify-between border-b border-[#273449] px-4 py-4">
              <span className="text-sm font-bold text-[#F2F5FC]">Economic Intelligence OS</span>
              <button ref={mobileMenuCloseRef} type="button" className="mobile-drawer-close" onClick={closeMobileMenu} aria-label="Close navigation">
                <X className="h-4 w-4 text-[#929EB3]" />
              </button>
            </div>
            <nav id="mobile-primary-navigation" aria-label="Primary navigation" className="flex-1 space-y-0.5 overflow-y-auto p-3">
              {visibleNavItems.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveNav(item.id);
                      closeMobileMenu();
                    }}
                    aria-current={activeNav === item.id ? "page" : undefined}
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
      <div inert={mobileMenuOpen} className="flex min-w-0 flex-1 flex-col">
        {/* Top Workspace Control Bar */}
        <header className="app-topbar sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 border-b border-[#273449] bg-[#080D17]/95 px-4 py-3 backdrop-blur">
          <div className="app-search-row flex items-center gap-3">
            <button
              type="button"
              ref={mobileMenuTriggerRef}
              onClick={() => setMobileMenuOpen(true)}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-primary-navigation"
              className="rounded border border-[#273449] p-1.5 text-[#929EB3] lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </button>

            <div className="app-search-field relative">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[#929EB3]" />
              <input
                type="text"
                aria-label="Cari indikator"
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

          <div className="workspace-controls flex flex-wrap items-center gap-2">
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
              aria-label={language === "id" ? "Switch to English" : "Ganti ke Bahasa Indonesia"}
              className="rounded border border-[#273449] bg-[#111827] px-2.5 py-1.5 text-xs font-medium text-[#929EB3] hover:text-[#F2F5FC]"
            >
              {language.toUpperCase()}
            </button>

            {/* Notification Bell */}
            <button
              type="button"
              onClick={() => setActiveNav("risk_radar")}
              aria-label={`Peringatan Risiko Ekonomi${unreadAlertCount > 0 ? `, ${unreadAlertCount} belum dibaca` : ""}`}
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
              onClick={handleManagePin}
              aria-label="Create or change PIN"
              title="Create or change PIN"
              className="rounded border border-[#273449] bg-[#111827] p-1.5 text-[#929EB3] hover:text-[#F2F5FC]"
            >
              <KeyRound className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => signOutUser()}
              aria-label="Keluar sesi"
              className="rounded border border-[#273449] bg-[#111827] p-1.5 text-[#929EB3] hover:text-[#F15B68]"
              title="Keluar Sesi"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </header>

        <main className="app-content mx-auto w-full max-w-[1600px] flex-1 p-4 sm:p-6">
          {pinError && !pinFormOpen && (
            <p className="login-error mb-4" role="status" aria-live="polite">
              {pinError}
            </p>
          )}
          {pinFormOpen && (
            <section className="pin-settings-panel mb-5" aria-labelledby="pin-settings-title">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="login-eyebrow text-xs font-medium text-[#22C9A0]">Account security</p>
                  <h2 id="pin-settings-title" className="mt-1 text-lg font-semibold text-[#F2F5FC]">
                    Create or change your PIN
                  </h2>
                  <p className="mt-1 text-sm text-[#A4AFC4]">
                    Verified account: {auth.currentUser?.email ?? user?.email}
                  </p>
                </div>
                <button
                  type="button"
                  className="mobile-drawer-close"
                  onClick={() => {
                    setPinFormOpen(false);
                    setNewPin("");
                    setConfirmPin("");
                    setPinError(null);
                  }}
                  aria-label="Close PIN settings"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <form className="pin-settings-form mt-5" onSubmit={handleSavePin} aria-labelledby="pin-settings-title">
                <div className="login-field">
                  <label htmlFor="new-pin">New 8-digit PIN</label>
                  <input
                    id="new-pin"
                    name="new-pin"
                    type="password"
                    inputMode="numeric"
                    pattern="[0-9]{8}"
                    autoComplete="new-password"
                    maxLength={8}
                    minLength={8}
                    required
                    value={newPin}
                    onChange={(event) => setNewPin(event.target.value)}
                    aria-describedby="pin-format-help"
                  />
                </div>
                <div className="login-field">
                  <label htmlFor="confirm-pin">Confirm new PIN</label>
                  <input
                    id="confirm-pin"
                    name="confirm-pin"
                    type="password"
                    inputMode="numeric"
                    pattern="[0-9]{8}"
                    autoComplete="new-password"
                    maxLength={8}
                    minLength={8}
                    required
                    value={confirmPin}
                    onChange={(event) => setConfirmPin(event.target.value)}
                    aria-invalid={Boolean(pinError)}
                    aria-describedby={pinError ? "pin-error" : undefined}
                  />
                </div>
                <p id="pin-format-help" className="login-field-help">
                  Choose eight digits. Firebase Authentication manages this credential; the app never stores the PIN in plaintext.
                </p>
                {pinError && <p id="pin-error" className="login-error" role="status" aria-live="polite">{pinError}</p>}
                <div className="flex flex-wrap gap-2">
                  <button type="submit" disabled={pinSaving} className="login-submit px-5">
                    {pinSaving ? "Saving..." : "Save PIN"}
                  </button>
                  <button
                    type="button"
                    className="login-cancel px-5"
                    onClick={() => {
                      setPinFormOpen(false);
                      setNewPin("");
                      setConfirmPin("");
                      setPinError(null);
                    }}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </section>
          )}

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
