import { useState } from "react";
import { Brain, Compass } from "lucide-react";

export type TheoryHubCategory =
  | "all"
  | "catalog"
  | "micro"
  | "monetary"
  | "fiscal"
  | "macro"
  | "dsge"
  | "markets"
  | "growth";

export interface TheoryHubModuleLink {
  id: string;
  label: string;
  targetId: string;
  category: Exclude<TheoryHubCategory, "all">;
}

export interface TheoryHubCategoryDef {
  id: TheoryHubCategory;
  label: string;
  description: string;
}

const STORAGE_CATEGORY_KEY = "ei_hub_active_category_v1";

export const THEORY_HUB_CATEGORIES: TheoryHubCategoryDef[] = [
  {
    id: "all",
    label: "Semua",
    description: "Seluruh modul interaktif, simulator kebijakan, dan ensiklopedia teori.",
  },
  {
    id: "catalog",
    label: "Teori & Katalog",
    description: "Panggung teori aktif, tur panduan, kalkulator rumus, dan 2.000 teori JEL.",
  },
  {
    id: "micro",
    label: "Ekonomi Mikro",
    description: "Keseimbangan pasar, pajak & kontrol harga, biaya & produksi, monopoli & diskriminasi harga, oligopoli & Nash, platform digital & jaringan, serta kota & sewa tanah.",
  },
  {
    id: "monetary",
    label: "Ekonomi Moneter",
    description: "Penciptaan uang, multiplier M1/M2 & OMO, perangkap likuiditas & QE, Aturan Taylor, mekanisme transmisi & lag kebijakan, bank run & kredit, serta Mundell-Fleming.",
  },
  {
    id: "fiscal",
    label: "Ekonomi Fiskal",
    description: "Kurva Laffer, rasio pajak & sektor informal, kalkulator utang/PDB & ruang fiskal, efisiensi CapEx & tax holiday vs FDI, pengampunan pajak & kepatuhan, belanja perpajakan (tax expenditure), kaidah kontra-siklis & dana stabilisasi SAL, batas defisit 3% & aturan utang 60% PDB (UU 17/2003), keberlanjutan utang (r−g), serta ekonomi politik & desentralisasi APBN.",
  },
  {
    id: "macro",
    label: "Makro & Kebijakan",
    description: "IS-LM/AS-AD, ketenagakerjaan & Phillips, pangan & inflasi bergejolak, sistem pembayaran & CBDC, dan backtesting data nyata.",
  },
  {
    id: "dsge",
    label: "DSGE & Dinamis",
    description: "Model New Keynesian DSGE, aturan Taylor, perbandingan IS-LM, IRF, serta Gelembung Aset & Momen Minsky.",
  },
  {
    id: "markets",
    label: "Pasar & Global",
    description: "Persaingan & kartel, perdagangan & tarif, komoditas, perumahan & KPR, transportasi & ERP, rantai pasok hilirisasi, maritim & tol laut, kreatif & HKI, pariwisata & event, dan jaringan sitasi.",
  },
  {
    id: "growth",
    label: "Pertumbuhan & Data",
    description: "Pertumbuhan Solow 2045, ekonometrika, ketimpangan Lorenz & Gini, pajak karbon, transisi energi & pasar karbon, demografi & pensiun, energi & BBM, pendidikan & AI, kesehatan JKN, kredit mikro & UMKM, bencana & asuransi iklim, serta air bersih & sanitasi.",
  },
];

export const THEORY_HUB_MODULES: TheoryHubModuleLink[] = [
  // Catalog & Core
  { id: "stage", label: "Panggung Teori Aktif", targetId: "theory-interactive-stage", category: "catalog" },
  { id: "walkthrough", label: "Tur Panduan", targetId: "hub-mod-walkthrough", category: "catalog" },
  { id: "calculator", label: "Kalkulator Rumus", targetId: "hub-mod-calculator", category: "catalog" },
  { id: "scenarios", label: "Skenario Tersimpan", targetId: "hub-mod-scenarios", category: "catalog" },
  { id: "encyclopedia", label: "Ensiklopedia 2.000", targetId: "hub-mod-encyclopedia", category: "catalog" },
  // Microeconomics
  { id: "market_eq", label: "Pasar, Pajak & Kontrol", targetId: "market-equilibrium-simulator", category: "micro" },
  { id: "cost", label: "Biaya & Produksi", targetId: "cost-production-simulator", category: "micro" },
  { id: "monopoly", label: "Monopoli & Harga", targetId: "monopoly-pricing-simulator", category: "micro" },
  { id: "oligopoly", label: "Oligopoli & Nash", targetId: "hub-mod-oligopoly", category: "micro" },
  { id: "platform", label: "Platform & Jaringan", targetId: "platform-network-simulator", category: "micro" },
  { id: "urban", label: "Kota & Sewa Tanah", targetId: "urban-land-rent-simulator", category: "micro" },
  // Monetary Economics
  { id: "money_multiplier", label: "Penciptaan Uang & OMO", targetId: "money-multiplier-simulator", category: "monetary" },
  { id: "taylor_rule", label: "Kalkulator Aturan Taylor", targetId: "taylor-rule-simulator", category: "monetary" },
  { id: "monetary_transmission", label: "Transmisi Moneter & Lag", targetId: "monetary-transmission-simulator", category: "monetary" },
  { id: "bankrun", label: "Bank Run & Kredit", targetId: "bank-run-credit-simulator", category: "monetary" },
  { id: "mundell", label: "Mundell-Fleming", targetId: "hub-mod-mundell", category: "monetary" },
  // Fiscal Economics
  { id: "laffer_tax", label: "Kurva Laffer & Rasio Pajak", targetId: "laffer-tax-simulator", category: "fiscal" },
  { id: "fiscal_space", label: "Utang/PDB & Ruang Fiskal", targetId: "fiscal-space-simulator", category: "fiscal" },
  { id: "capex_fdi", label: "Efisiensi CapEx & Tax Holiday", targetId: "capex-tax-holiday-simulator", category: "fiscal" },
  { id: "tax_amnesty", label: "Tax Amnesty & Kepatuhan", targetId: "tax-amnesty-simulator", category: "fiscal" },
  { id: "tax_expenditure", label: "Belanja Perpajakan & Sektor", targetId: "tax-expenditure-simulator", category: "fiscal" },
  { id: "fiscal_sal", label: "Kaidah Kontra-Siklis & SAL", targetId: "fiscal-stabilization-simulator", category: "fiscal" },
  { id: "fiscal_rule_3_60", label: "Batas Defisit 3% & Utang 60%", targetId: "fiscal-rule-compliance-simulator", category: "fiscal" },
  { id: "fiscal", label: "Fiskal & Utang (r−g)", targetId: "fiscal-debt-simulator", category: "fiscal" },
  { id: "political", label: "Politik & Desentralisasi", targetId: "political-fiscal-simulator", category: "fiscal" },
  // Macro & Policy
  { id: "islm", label: "IS-LM & AS-AD", targetId: "hub-mod-islm", category: "macro" },
  { id: "phillips", label: "Tenaga Kerja & Phillips", targetId: "labor-phillips-simulator", category: "macro" },
  { id: "food", label: "Pangan & Inflasi Bergejolak", targetId: "food-inflation-simulator", category: "macro" },
  { id: "cbdc", label: "Pembayaran & CBDC", targetId: "payment-cbdc-simulator", category: "macro" },
  { id: "backtest", label: "Backtesting Data Nyata", targetId: "hub-mod-backtest", category: "macro" },
  // DSGE & Dynamic
  { id: "dsge_sim", label: "DSGE & Taylor Rule", targetId: "hub-mod-dsge-sim", category: "dsge" },
  { id: "dsge_cmp", label: "DSGE vs IS-LM", targetId: "hub-mod-dsge-cmp", category: "dsge" },
  { id: "dsge_ref", label: "Referensi Rumus DSGE", targetId: "hub-mod-dsge-ref", category: "dsge" },
  { id: "dsge_tour", label: "Tur DSGE", targetId: "hub-mod-dsge-tour", category: "dsge" },
  { id: "dsge_irf", label: "Kurva IRF", targetId: "hub-mod-dsge-irf", category: "dsge" },
  { id: "minsky", label: "Gelembung & Minsky", targetId: "minsky-bubble-simulator", category: "dsge" },
  // Markets & Global
  { id: "antitrust", label: "Persaingan & Kartel", targetId: "antitrust-cartel-simulator", category: "markets" },
  { id: "trade", label: "Perdagangan & Tarif", targetId: "international-trade-simulator", category: "markets" },
  { id: "commodity", label: "Komoditas & Dutch Disease", targetId: "commodity-cycle-simulator", category: "markets" },
  { id: "housing", label: "Perumahan & KPR", targetId: "housing-mortgage-simulator", category: "markets" },
  { id: "transit", label: "Transportasi & ERP", targetId: "transit-congestion-simulator", category: "markets" },
  { id: "gvc", label: "Rantai Pasok & Hilirisasi", targetId: "supply-chain-downstream-simulator", category: "markets" },
  { id: "maritime", label: "Maritim & Tol Laut", targetId: "maritime-logistics-simulator", category: "markets" },
  { id: "creative", label: "Kreatif & HKI", targetId: "creative-ip-simulator", category: "markets" },
  { id: "tourism", label: "Pariwisata & Event", targetId: "tourism-events-simulator", category: "markets" },
  { id: "citation", label: "Jaringan Sitasi", targetId: "hub-mod-citation", category: "markets" },
  // Growth & Data
  { id: "solow", label: "Solow & Jebakan 2045", targetId: "solow-growth-simulator", category: "growth" },
  { id: "econometrics", label: "Ekonometrika & DiD", targetId: "econometrics-sandbox", category: "growth" },
  { id: "inequality", label: "Gini & Kurva Lorenz", targetId: "inequality-lorenz-simulator", category: "growth" },
  { id: "carbon", label: "Lingkungan & Pajak Karbon", targetId: "carbon-policy-simulator", category: "growth" },
  { id: "green_energy", label: "Transisi Energi & Karbon", targetId: "green-energy-carbon-simulator", category: "growth" },
  { id: "demography", label: "Demografi & Pensiun", targetId: "demographic-pension-simulator", category: "growth" },
  { id: "energy", label: "Energi & Subsidi BBM", targetId: "energy-subsidy-simulator", category: "growth" },
  { id: "education", label: "Pendidikan & Otomasi AI", targetId: "education-ai-simulator", category: "growth" },
  { id: "health", label: "Kesehatan, JKN & Pandemi", targetId: "health-pandemic-simulator", category: "growth" },
  { id: "microfinance", label: "Kredit Mikro & UMKM", targetId: "microfinance-msme-simulator", category: "growth" },
  { id: "disaster", label: "Bencana & Asuransi Iklim", targetId: "disaster-climate-simulator", category: "growth" },
  { id: "water", label: "Air Bersih & Sanitasi", targetId: "water-sanitation-simulator", category: "growth" },
];

export function shouldShowHubSection(
  activeCategory: TheoryHubCategory,
  sectionCategory: Exclude<TheoryHubCategory, "all">
): boolean {
  return activeCategory === "all" || activeCategory === sectionCategory;
}

export function getModulesForCategory(
  category: TheoryHubCategory
): TheoryHubModuleLink[] {
  if (category === "all") return THEORY_HUB_MODULES;
  return THEORY_HUB_MODULES.filter((m) => m.category === category);
}

export function loadSavedHubCategory(): TheoryHubCategory {
  if (typeof window === "undefined") return "all";
  try {
    const raw = window.localStorage.getItem(STORAGE_CATEGORY_KEY);
    if (raw && THEORY_HUB_CATEGORIES.some((c) => c.id === raw)) {
      return raw as TheoryHubCategory;
    }
    return "all";
  } catch {
    return "all";
  }
}

export function saveHubCategory(category: TheoryHubCategory): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_CATEGORY_KEY, category);
  } catch {
    // ignore storage errors
  }
}

interface TheoryHubCategoryNavProps {
  activeCategory: TheoryHubCategory;
  onSelectCategory: (category: TheoryHubCategory) => void;
  onOpenBehavioralLab: () => void;
}

export function TheoryHubCategoryNav({
  activeCategory,
  onSelectCategory,
  onOpenBehavioralLab,
}: TheoryHubCategoryNavProps) {
  const [activeAnchorId, setActiveAnchorId] = useState<string | null>(null);

  const activeCategoryDef =
    THEORY_HUB_CATEGORIES.find((c) => c.id === activeCategory) ?? THEORY_HUB_CATEGORIES[0];
  const visibleLinks = getModulesForCategory(activeCategory);

  const handleJump = (link: TheoryHubModuleLink) => {
    setActiveAnchorId(link.id);
    window.requestAnimationFrame(() => {
      document.getElementById(link.targetId)?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    });
  };

  return (
    <nav
      aria-label="Navigasi kategori modul Hub Teori"
      className="rounded-md border border-[#D6D1C7] bg-[#FAF8F5]/95 px-3.5 py-2.5 backdrop-blur-sm md:sticky md:top-0 md:z-20 space-y-2"
    >
      {/* Primary Category Tabs Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          role="tablist"
          aria-label="Filter kategori simulator Hub Teori"
          className="flex items-center gap-1 overflow-x-auto pb-0.5 md:pb-0"
        >
          {THEORY_HUB_CATEGORIES.map((cat) => {
            const active = cat.id === activeCategory;
            const count =
              cat.id === "all"
                ? THEORY_HUB_MODULES.length
                : THEORY_HUB_MODULES.filter((m) => m.category === cat.id).length;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setActiveAnchorId(null);
                  onSelectCategory(cat.id);
                }}
                className={`inline-flex min-h-[34px] items-center gap-1.5 whitespace-nowrap shrink-0 rounded px-2.5 py-1 text-xs font-medium transition-colors duration-150 ${
                  active
                    ? "bg-[#121212] text-white"
                    : "text-[#3F3D39] hover:bg-white hover:text-[#121212]"
                }`}
              >
                <span>{cat.label}</span>
                <span
                  className={`font-mono-tabular text-[10px] ${
                    active ? "text-white/75" : "text-[#787268]"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onOpenBehavioralLab}
          className="inline-flex min-h-[34px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded border border-[#D6D1C7] bg-white px-2.5 py-1 text-xs font-medium text-[#121212] transition-colors hover:border-[#006BA2] hover:text-[#006BA2]"
        >
          <Brain className="h-3.5 w-3.5 text-[#006BA2]" aria-hidden="true" />
          Lab Bias Perilaku
        </button>
      </div>

      {/* Quick-Jump Inline Directory Strip */}
      <div className="flex items-center gap-2 overflow-x-auto border-t border-[#E6E2DA] pt-1.5 text-[11px]">
        <span className="inline-flex shrink-0 items-center gap-1 font-medium text-[#59554E]">
          <Compass className="h-3 w-3" aria-hidden="true" />
          Lompat:
        </span>
        <div className="flex items-center gap-1.5">
          {visibleLinks.map((link, idx) => (
            <div key={link.id} className="inline-flex shrink-0 items-center gap-1.5">
              {idx > 0 && (
                <span className="text-[#C8C2B7]" aria-hidden="true">
                  ·
                </span>
              )}
              <button
                type="button"
                onClick={() => handleJump(link)}
                className={`whitespace-nowrap transition-colors hover:text-[#E3120B] ${
                  activeAnchorId === link.id
                    ? "font-semibold text-[#E3120B]"
                    : "text-[#3F3D39]"
                }`}
              >
                {link.label}
              </button>
            </div>
          ))}
        </div>
        <span className="ml-auto hidden shrink-0 text-[10px] text-[#787268] lg:inline">
          {activeCategoryDef.description}
        </span>
      </div>
    </nav>
  );
}
