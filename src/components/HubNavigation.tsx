import {
  Activity,
  BookOpen,
  Bot,
  Compass,
  Cpu,
  Globe,
} from "lucide-react";
import headerBannerImg from "../assets/images/econ_header_banner_1797942511599.jpg";
import { SupportedLanguage } from "../lib/formatters";
import { Permission } from "../lib/rbac";
import { NavSectionId } from "../store/useAppStore";

export type HubId =
  | "hub_overview"
  | "hub_macro"
  | "hub_analytics"
  | "hub_learning"
  | "hub_forecast_risk"
  | "hub_research_reports";

export interface HubTabItem {
  id: NavSectionId;
  labelId: string;
  labelEn: string;
  requiredPermission?: Permission;
}

export interface HubDefinition {
  id: HubId;
  sectionLabelId: string;
  sectionLabelEn: string;
  labelId: string;
  labelEn: string;
  subtitleId: string;
  subtitleEn: string;
  icon: React.ComponentType<{ className?: string }>;
  defaultNav: NavSectionId;
  tabs: HubTabItem[];
  /** Secondary NavSectionIds that belong to this Hub even when not shown as a primary tab */
  secondaryNavIds?: NavSectionId[];
}

export const HUB_DEFINITIONS: HubDefinition[] = [
  {
    id: "hub_overview",
    sectionLabelId: "WORKSPACE UTAMA",
    sectionLabelEn: "CORE WORKSPACE",
    labelId: "Ringkasan & Data",
    labelEn: "Overview & Data",
    subtitleId: "Dasbor makroekonomi utama dan direktori lengkap seri indikator ekonomi.",
    subtitleEn: "Primary macroeconomic dashboard and full indicator data directory.",
    icon: Activity,
    defaultNav: "executive_overview",
    tabs: [
      { id: "executive_overview", labelId: "Ringkasan Eksekutif", labelEn: "Executive Overview" },
      { id: "data_center", labelId: "Pusat Data Ekonomi", labelEn: "Economic Data Center" },
      { id: "erd_architecture", labelId: "Peta ERD & Relasi Sistem", labelEn: "ERD & Relation Map" },
    ],
    secondaryNavIds: ["data_sources"],
  },
  {
    id: "hub_macro",
    sectionLabelId: "MODUL EKONOMI",
    sectionLabelEn: "ECONOMIC MODULES",
    labelId: "Hub Indikator Makro",
    labelEn: "Macro Indicators Hub",
    subtitleId: "Eksplorasi tematik inflasi, suku bunga, kurs, komoditas, pertumbuhan, tenaga kerja, industri, dan global.",
    subtitleEn: "Thematic exploration of inflation, rates, FX, commodities, growth, labor, industry, and global macro.",
    icon: Globe,
    defaultNav: "hub_15_explorer",
    tabs: [
      { id: "hub_15_explorer", labelId: "Semua 15 Hub", labelEn: "All 15 Hubs" },
      { id: "inflation", labelId: "Inflasi", labelEn: "Inflation" },
      { id: "interest_rates", labelId: "Suku Bunga", labelEn: "Interest Rates" },
      { id: "fx_intelligence", labelId: "Kurs & Valas", labelEn: "FX" },
      { id: "commodities", labelId: "Komoditas", labelEn: "Commodities" },
      { id: "gdp_growth", labelId: "PDB & Pertumbuhan", labelEn: "GDP & Growth" },
    ],
    secondaryNavIds: ["labor", "industry", "global_macro"],
  },
  {
    id: "hub_analytics",
    sectionLabelId: "MODUL EKONOMI",
    sectionLabelEn: "ECONOMIC MODULES",
    labelId: "Hub Analitik Makro",
    labelEn: "Economic Analytics Hub",
    subtitleId: "Transmission graph, rezim pertumbuhan–inflasi, Taylor Rule, DSA, shock simulator, korelasi, dan narasi terstruktur.",
    subtitleEn: "Transmission graph, growth-inflation regimes, Taylor Rule, DSA, shock simulator, correlations, and narratives.",
    icon: Compass,
    defaultNav: "macro_os_lab",
    tabs: [
      { id: "macro_os_lab", labelId: "Intelligence Lab", labelEn: "Intelligence Lab" },
      { id: "financial_impact", labelId: "Kokpit Stres & Sektor", labelEn: "Corporate & Sector Stress" },
      { id: "analytics_overview", labelId: "Ringkasan", labelEn: "Overview" },
      { id: "p4_correlation", labelId: "Korelasi", labelEn: "Correlation" },
      { id: "p4_country_compare", labelId: "Perbandingan Negara", labelEn: "Countries" },
      { id: "p4_narrative", labelId: "Narasi Makro", labelEn: "Narratives" },
    ],
    secondaryNavIds: [
      "p4_cycle",
      "p4_regime",
      "p4_indicator_calc",
      "p4_statistics",
      "p4_event_study",
      "p4_industry_research",
      "p4_research_workspace",
      "p4_custom_indicator",
    ],
  },
  {
    id: "hub_learning",
    sectionLabelId: "MODUL EKONOMI",
    sectionLabelEn: "ECONOMIC MODULES",
    labelId: "Hub 2.000 Teori Ekonomi",
    labelEn: "2,000 Economic Theories",
    subtitleId: "Ensiklopedia interaktif 2.000 teori ekonomi lintas 16 domain JEL dengan animasi kurva visual, data empiris & referensi ilmiah.",
    subtitleEn: "Interactive encyclopedia of 2,000 economic theories across 16 JEL domains with animated visual charts and academic citations.",
    icon: BookOpen,
    defaultNav: "economic_theories",
    tabs: [
      { id: "economic_theories", labelId: "Lab & Direktori 2.000 Teori", labelEn: "2,000 Theories Lab & Directory" },
    ],
  },
  {
    id: "hub_forecast_risk",
    sectionLabelId: "MODUL EKONOMI",
    sectionLabelEn: "ECONOMIC MODULES",
    labelId: "Proyeksi & Risiko",
    labelEn: "Forecast & Risk",
    subtitleId: "Proyeksi seri waktu, lab ekonometrika & ML lanjutan, nowcasting makro, dan pemantauan sinyal risiko ekonomi.",
    subtitleEn: "Time-series forecasting, advanced econometric & ML labs, macro nowcasting, and risk signal monitoring.",
    icon: Cpu,
    defaultNav: "forecasting",
    tabs: [
      { id: "forecasting", labelId: "Proyeksi & Nowcasting", labelEn: "Forecasting & Nowcasting", requiredPermission: "run_forecast" },
      { id: "p5_dashboard", labelId: "Suite Ekonometrika & ML", labelEn: "Econometrics & ML Suite", requiredPermission: "run_forecast" },
      { id: "risk_radar", labelId: "Radar Risiko Ekonomi", labelEn: "Economic Risk Radar" },
    ],
    secondaryNavIds: [
      "model_governance",
      "p5_dashboard",
      "p5_workspace",
      "p5_model_library",
      "p5_model_comparison",
      "p5_arima_lab",
      "p5_var_vecm_lab",
      "p5_bayesian_lab",
      "p5_statespace_lab",
      "p5_garch_lab",
      "p5_ml_lab",
      "p5_dl_lab",
      "p5_ensemble_center",
      "p5_nowcast_center",
      "p5_backtesting",
      "p5_model_registry",
      "p5_monitoring",
      "p5_narrative_center",
      "p5_reports",
      "p5_governance",
    ],
  },
  {
    id: "hub_research_reports",
    sectionLabelId: "RISET & PUBLIKASI",
    sectionLabelEn: "RESEARCH & OUTPUTS",
    labelId: "Workspace Riset & Laporan",
    labelEn: "Research & Reports",
    subtitleId: "Sintesis multi-agen AI makroekonomi dan pembuatan publikasi laporan berkala.",
    subtitleEn: "Multi-agent macroeconomic AI research and periodic report publications.",
    icon: Bot,
    defaultNav: "ai_workspace",
    tabs: [
      { id: "ai_workspace", labelId: "Riset AI Makro", labelEn: "AI Macro Research", requiredPermission: "run_ai_agent" },
      { id: "reports", labelId: "Laporan & Publikasi", labelEn: "Reports & Publications", requiredPermission: "generate_reports" },
    ],
    secondaryNavIds: ["administration", "development_center"],
  },
];

export function findHubForNav(navId: NavSectionId): HubDefinition {
  const matched = HUB_DEFINITIONS.find(
    (hub) =>
      hub.tabs.some((tab) => tab.id === navId) ||
      hub.secondaryNavIds?.includes(navId)
  );
  return matched ?? HUB_DEFINITIONS[0];
}

export function getVisibleHubs(userPermissions: Permission[] = []): HubDefinition[] {
  return HUB_DEFINITIONS.map((hub) => {
    const visibleTabs = hub.tabs.filter(
      (tab) => !tab.requiredPermission || userPermissions.includes(tab.requiredPermission)
    );
    return {
      ...hub,
      tabs: visibleTabs,
      defaultNav: visibleTabs.some((t) => t.id === hub.defaultNav)
        ? hub.defaultNav
        : visibleTabs[0]?.id ?? hub.defaultNav,
    };
  }).filter((hub) => hub.tabs.length > 0);
}

interface HubHeaderBarProps {
  hub: HubDefinition;
  activeNav: NavSectionId;
  language: SupportedLanguage;
  unreadAlertCount: number;
  onSelectTab: (navId: NavSectionId) => void;
}

export function HubHeaderBar({
  hub,
  activeNav,
  language,
  unreadAlertCount,
  onSelectTab,
}: HubHeaderBarProps) {
  const Icon = hub.icon;
  const isSecondaryView = !hub.tabs.some((tab) => tab.id === activeNav);

  return (
    <div className="hub-hero-banner mb-4">
      {/* Image background + crimson editorial gradient scrim */}
      <div className="relative overflow-hidden px-4 py-4 sm:px-5 sm:py-4.5">
        <img
          src={headerBannerImg}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="hub-hero-img pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
        />
        <div
          aria-hidden="true"
          className="hub-hero-scrim pointer-events-none absolute inset-0"
        />
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/30 bg-white/15 text-white backdrop-blur-md shadow-sm">
              <Icon className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <div>
              <h1 className="font-serif text-lg font-bold leading-tight tracking-tight text-white drop-shadow-sm sm:text-xl">
                {language === "en" ? hub.labelEn : hub.labelId}
              </h1>
              <p className="mt-0.5 max-w-2xl text-xs text-white/90">
                {language === "en" ? hub.subtitleEn : hub.subtitleId}
              </p>
            </div>
          </div>
          {isSecondaryView && (
            <button
              type="button"
              onClick={() => onSelectTab(hub.defaultNav)}
              className="rounded-md border border-white/40 bg-white/15 px-3 py-1.5 text-[11px] font-semibold text-white backdrop-blur-md transition-colors hover:bg-white/25 whitespace-nowrap"
            >
              {language === "en" ? "Back to Hub Overview" : "Kembali ke Ringkasan Hub"}
            </button>
          )}
        </div>
      </div>

      {/* Frosted glass horizontal sub-tab rail */}
      <div
        role="tablist"
        aria-label={language === "en" ? hub.labelEn : hub.labelId}
        className="flex gap-1 overflow-x-auto border-t border-white/45 bg-white/90 px-3 py-1.5 backdrop-blur-md"
      >
        {hub.tabs.map((tab) => {
          const active = activeNav === tab.id;
          const showBadge = tab.id === "risk_radar" && unreadAlertCount > 0;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onSelectTab(tab.id)}
              className={`relative shrink-0 whitespace-nowrap rounded-md px-3 py-1.5 text-xs transition-all duration-200 active:scale-95 ${
                active
                  ? "btn-red-gradient font-semibold text-white"
                  : "font-medium text-[#3F3D39] hover:-translate-y-0.5 hover:bg-[#E3120B]/8 hover:text-[#121212]"
              }`}
            >
              <span className="inline-flex items-center gap-1.5">
                {language === "en" ? tab.labelEn : tab.labelId}
                {showBadge && (
                  <span
                    className={`font-mono-tabular anim-badge-pop inline-flex items-center gap-1 text-[10px] font-bold ${
                      active ? "text-white/95" : "text-[#B91C1C]"
                    }`}
                  >
                    <span className="anim-live-dot" aria-hidden="true" />
                    ({unreadAlertCount})
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
