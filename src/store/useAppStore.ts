import { create } from "zustand";
import { SupportedCurrency, SupportedLanguage } from "../lib/formatters";
import { Permission } from "../lib/rbac";

export type NavSectionId =
  | "executive_overview"
  | "erd_architecture"
  | "economic_theories"
  | "hub_15_explorer"
  | "macro_os_lab"
  | "data_center"
  | "inflation"
  | "interest_rates"
  | "fx_intelligence"
  | "commodities"
  | "gdp_growth"
  | "labor"
  | "industry"
  | "global_macro"
  | "forecasting"
  | "scenarios"
  | "financial_impact"
  | "risk_radar"
  | "ai_workspace"
  | "reports"
  | "model_governance"
  | "data_sources"
  | "administration"
  | "development_center"
  | "analytics_overview"
  | "p4_indicator_calc"
  | "p4_correlation"
  | "p4_statistics"
  | "p4_cycle"
  | "p4_regime"
  | "p4_event_study"
  | "p4_country_compare"
  | "p4_industry_research"
  | "p4_research_workspace"
  | "p4_custom_indicator"
  | "p4_narrative"
  | "p4_financial_transmission"
  | "p5_dashboard"
  | "p5_workspace"
  | "p5_model_library"
  | "p5_model_comparison"
  | "p5_arima_lab"
  | "p5_var_vecm_lab"
  | "p5_bayesian_lab"
  | "p5_statespace_lab"
  | "p5_garch_lab"
  | "p5_ml_lab"
  | "p5_dl_lab"
  | "p5_ensemble_center"
  | "p5_nowcast_center"
  | "p5_backtesting"
  | "p5_model_registry"
  | "p5_monitoring"
  | "p5_narrative_center"
  | "p5_reports"
  | "p5_governance";

export interface IndicatorSummary {
  id: string;
  code: string;
  name: string;
  nameEn: string;
  category: string;
  subCategory: string | null;
  countryCode: string;
  region: string;
  unit: string;
  frequency: string;
  sourceCode: string;
  isLeading: boolean;
  description: string | null;
  latestValue: number | null;
  previousValue: number | null;
  latestDate: string | null;
  delta: number | null;
  surprise: number | null;
  sparkline: Array<{ date: string; value: number }>;
}

export interface UserProfile {
  id: string;
  uid: string;
  email: string;
  displayName: string | null;
  role: string;
  organizationId: string | null;
  activeCompanyId: string | null;
  preferredLanguage: string;
  permissions: Permission[];
}

export type SyncStatus = "online" | "offline" | "syncing" | "failed";

interface AppState {
  idToken: string | null;
  user: UserProfile | null;
  activeNav: NavSectionId;
  language: SupportedLanguage;
  currency: SupportedCurrency;
  countryFilter: string;
  periodFilter: "6M" | "12M" | "24M";
  globalSearch: string;
  indicators: IndicatorSummary[];
  watchlistCodes: string[];
  syncStatus: SyncStatus;
  pendingSyncCount: number;
  lastSyncedAt: string | null;
  unreadAlertCount: number;
  theme: "light" | "dark";
  presentationMode: boolean;
  sidebarCollapsed: boolean;
  splitScreenMode: boolean;
  splitSecondaryNav: NavSectionId;
  setTheme: (theme: "light" | "dark") => void;
  setPresentationMode: (active: boolean) => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  setSplitScreenMode: (active: boolean) => void;
  setSplitSecondaryNav: (nav: NavSectionId) => void;
  setIdToken: (token: string | null) => void;
  setBootstrap: (payload: {
    user: UserProfile;
    watchlistCodes: string[];
  }) => void;
  setActiveNav: (nav: NavSectionId) => void;
  setLanguage: (lang: SupportedLanguage) => void;
  setCurrency: (currency: SupportedCurrency) => void;
  setCountryFilter: (country: string) => void;
  setPeriodFilter: (period: "6M" | "12M" | "24M") => void;
  setGlobalSearch: (q: string) => void;
  setIndicators: (inds: IndicatorSummary[]) => void;
  setWatchlistCodes: (codes: string[]) => void;
  setSyncMeta: (meta: { status?: SyncStatus; pendingCount?: number; lastSyncedAt?: string | null }) => void;
  setUnreadAlertCount: (count: number) => void;
  resetSession: () => void;
}

export const useAppStore = create<AppState>((set) => ({
  idToken: null,
  user: null,
  activeNav: "executive_overview",
  language: "id",
  currency: "IDR",
  countryFilter: "ALL",
  periodFilter: "24M",
  globalSearch: "",
  indicators: [],
  watchlistCodes: ["IDN_CPI_YOY", "IDN_BI_RATE", "FX_USD_IDR", "IDN_GDP_YOY"],
  syncStatus: typeof navigator !== "undefined" && !navigator.onLine ? "offline" : "online",
  pendingSyncCount: 0,
  lastSyncedAt: null,
  unreadAlertCount: 0,
  theme:
    typeof window !== "undefined" && window.localStorage.getItem("ei_theme_v1") === "dark"
      ? "dark"
      : "light",
  presentationMode: false,
  sidebarCollapsed:
    typeof window !== "undefined" && window.localStorage.getItem("ei_sidebar_collapsed_v1") === "1",
  splitScreenMode: false,
  splitSecondaryNav: "macro_os_lab",
  setTheme: (theme) => {
    if (typeof window !== "undefined") {
      window.localStorage.setItem("ei_theme_v1", theme);
      document.documentElement.classList.toggle("dark", theme === "dark");
    }
    set({ theme });
  },
  setPresentationMode: (presentationMode) => set({ presentationMode }),
  setSidebarCollapsed: (sidebarCollapsed) => {
    if (typeof window !== "undefined") {
      window.localStorage.setItem("ei_sidebar_collapsed_v1", sidebarCollapsed ? "1" : "0");
    }
    set({ sidebarCollapsed });
  },
  setSplitScreenMode: (splitScreenMode) => set({ splitScreenMode }),
  setSplitSecondaryNav: (splitSecondaryNav) => set({ splitSecondaryNav }),
  setIdToken: (token) => set({ idToken: token }),
  setBootstrap: ({ user, watchlistCodes }) =>
    set({
      user,
      language: user.preferredLanguage === "en" ? "en" : "id",
      watchlistCodes,
    }),
  setActiveNav: (activeNav) => set({ activeNav }),
  setLanguage: (language) => set({ language }),
  setCurrency: (currency) => set({ currency }),
  setCountryFilter: (countryFilter) => set({ countryFilter }),
  setPeriodFilter: (periodFilter) => set({ periodFilter }),
  setGlobalSearch: (globalSearch) => set({ globalSearch }),
  setIndicators: (indicators) => set({ indicators }),
  setWatchlistCodes: (watchlistCodes) => set({ watchlistCodes }),
  setSyncMeta: (meta) =>
    set((s) => ({
      syncStatus: meta.status ?? s.syncStatus,
      pendingSyncCount: meta.pendingCount ?? s.pendingSyncCount,
      lastSyncedAt: meta.lastSyncedAt !== undefined ? meta.lastSyncedAt : s.lastSyncedAt,
    })),
  setUnreadAlertCount: (unreadAlertCount) => set({ unreadAlertCount }),
  resetSession: () =>
    set({
      idToken: null,
      user: null,
      indicators: [],
    }),
}));
