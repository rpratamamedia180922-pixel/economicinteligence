import { create } from "zustand";
import { SupportedCurrency, SupportedLanguage } from "../lib/formatters";
import { Permission } from "../lib/rbac";

export type NavSectionId =
  | "executive_overview"
  | "logical_flow"
  | "data_hub"
  | "macro_hub"
  | "analytics_hub"
  | "forecasting_hub"
  | "scenario_impact_hub"
  | "ai_research_hub"
  | "governance_hub"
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
  | "settings"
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

export interface DatabaseModeInfo {
  mode: "postgres" | "embedded-pglite";
  dataDir?: string;
}

export interface CompanySummary {
  id: string;
  organizationId: string;
  code: string;
  name: string;
  industry: string;
  countryCode: string;
  baseCurrency: string;
  annualRevenueIdr: string;
  ebitdaMarginPct: string;
  totalDebtIdr: string;
}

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
  pinStatusLoaded: boolean;
  pinEnabled: boolean;
  pinIsDefault: boolean;
  pinAuthenticated: boolean;
  pinAutoLockMinutes: number;
  pinUpdatedAt: string | null;
  pinDatabaseMode: DatabaseModeInfo | null;
  uiDensity: "comfortable" | "compact";
  user: UserProfile | null;
  companies: CompanySummary[];
  activeCompanyId: string | null;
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
  setIdToken: (token: string | null) => void;
  setUiDensity: (density: "comfortable" | "compact") => void;
  setPinState: (payload: {
    loaded?: boolean;
    enabled?: boolean;
    isDefault?: boolean;
    authenticated?: boolean;
    autoLockMinutes?: number;
    updatedAt?: string | null;
    databaseMode?: DatabaseModeInfo | null;
    token?: string | null;
  }) => void;
  lockWorkspace: () => void;
  setBootstrap: (payload: {
    user: UserProfile;
    companies: CompanySummary[];
    activeCompany: CompanySummary | null;
    watchlistCodes: string[];
  }) => void;
  setActiveNav: (nav: NavSectionId) => void;
  setActiveCompanyId: (companyId: string) => void;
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
  pinStatusLoaded: false,
  pinEnabled: true,
  pinIsDefault: false,
  pinAuthenticated: false,
  pinAutoLockMinutes: 0,
  pinUpdatedAt: null,
  pinDatabaseMode: null,
  uiDensity: "comfortable",
  user: null,
  companies: [],
  activeCompanyId: null,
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
  setIdToken: (token) => set({ idToken: token }),
  setUiDensity: (uiDensity) => set({ uiDensity }),
  setPinState: (payload) =>
    set((s) => ({
      pinStatusLoaded: payload.loaded ?? s.pinStatusLoaded,
      pinEnabled: payload.enabled ?? s.pinEnabled,
      pinIsDefault: payload.isDefault ?? s.pinIsDefault,
      pinAuthenticated: payload.authenticated ?? s.pinAuthenticated,
      pinAutoLockMinutes: payload.autoLockMinutes ?? s.pinAutoLockMinutes,
      pinUpdatedAt: payload.updatedAt !== undefined ? payload.updatedAt : s.pinUpdatedAt,
      pinDatabaseMode: payload.databaseMode !== undefined ? payload.databaseMode : s.pinDatabaseMode,
      idToken: payload.token !== undefined ? payload.token : s.idToken,
    })),
  lockWorkspace: () =>
    set({
      idToken: null,
      pinAuthenticated: false,
    }),
  setBootstrap: ({ user, companies, activeCompany, watchlistCodes }) =>
    set({
      user,
      companies,
      activeCompanyId: activeCompany?.id ?? user.activeCompanyId,
      language: user.preferredLanguage === "en" ? "en" : "id",
      watchlistCodes,
    }),
  setActiveNav: (activeNav) => set({ activeNav }),
  setActiveCompanyId: (activeCompanyId) => set({ activeCompanyId }),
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
      pinAuthenticated: false,
      user: null,
      companies: [],
      activeCompanyId: null,
      indicators: [],
    }),
}));
