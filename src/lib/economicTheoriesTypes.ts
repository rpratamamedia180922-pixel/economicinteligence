export type TheoryChartArchetype =
  | "supply_demand_equilibrium"
  | "is_lm_macro"
  | "phillips_as_ad"
  | "solow_growth"
  | "lorenz_kuznets"
  | "indifference_production"
  | "yield_monetary_taylor"
  | "game_theory_payoff"
  | "finance_capm_option"
  | "trade_comparative_gravity"
  | "business_cycle_impulse"
  | "econometric_distribution";

export interface TheoryReference {
  citation: string;
  journalOrPublisher: string;
  year: number;
  url: string;
  dataSourceLabel: string;
  dataSourceUrl: string;
}

export interface EconomicTheoryEntry {
  id: string; // TH-0001 .. TH-2000
  jelCode: string;
  domainId: string;
  domainLabel: string;
  titleId: string;
  titleEn: string;
  economist: string;
  year: number;
  isFlagship: boolean;
  summaryId: string;
  formula: string;
  chartType: TheoryChartArchetype;
  defaultParams: { p1: number; p2: number; p3: number };
  relatedIndicatorCodes: string[];
  references: TheoryReference[];
}

export interface JelDomainMeta {
  id: string;
  jelPrefix: string;
  labelId: string;
  labelEn: string;
  defaultChart: TheoryChartArchetype;
  relatedIndicators: string[];
  canonicalSource: { label: string; url: string };
}

export const JEL_DOMAINS: JelDomainMeta[] = [
  {
    id: "methodology_history",
    jelPrefix: "A–B",
    labelId: "Metodologi & Aliran Pemikiran",
    labelEn: "Methodology & Schools of Thought",
    defaultChart: "supply_demand_equilibrium",
    relatedIndicators: ["IDN_GDP_YOY", "IDN_CPI_YOY"],
    canonicalSource: { label: "History of Political Economy / RePEc", url: "https://ideas.repec.org/j/B.html" },
  },
  {
    id: "econometrics_quant",
    jelPrefix: "C",
    labelId: "Ekonometrika & Metode Kuantitatif",
    labelEn: "Econometrics & Quantitative Methods",
    defaultChart: "econometric_distribution",
    relatedIndicators: ["IDN_CPI_YOY", "FX_USD_IDR"],
    canonicalSource: { label: "Econometrica / NBER Methods", url: "https://ideas.repec.org/j/C.html" },
  },
  {
    id: "microeconomics_decision",
    jelPrefix: "D",
    labelId: "Mikroekonomi & Teori Keputusan",
    labelEn: "Microeconomics & Decision Theory",
    defaultChart: "indifference_production",
    relatedIndicators: ["IDN_CPI_YOY", "IDN_UNEMP"],
    canonicalSource: { label: "Microeconomic Theory Archive / RePEc", url: "https://ideas.repec.org/j/D.html" },
  },
  {
    id: "game_theory_info",
    jelPrefix: "C7–D8",
    labelId: "Teori Permainan & Informasi Asimetris",
    labelEn: "Game Theory & Information Economics",
    defaultChart: "game_theory_payoff",
    relatedIndicators: ["IDN_BI_RATE", "IDN_GDP_YOY"],
    canonicalSource: { label: "Nobel Prize Economics Archive", url: "https://www.nobelprize.org/prizes/lists/all-prizes-in-economic-sciences/" },
  },
  {
    id: "macro_monetary",
    jelPrefix: "E1–E5",
    labelId: "Makroekonomi & Kebijakan Moneter",
    labelEn: "Macroeconomics & Monetary Policy",
    defaultChart: "is_lm_macro",
    relatedIndicators: ["IDN_BI_RATE", "IDN_CPI_YOY", "IDN_GDP_YOY"],
    canonicalSource: { label: "Bank Indonesia / IMF Monetary Papers", url: "https://www.bi.go.id/id/publikasi/kajian/Default.aspx" },
  },
  {
    id: "inflation_cycles",
    jelPrefix: "E3–E6",
    labelId: "Inflasi, Siklus Bisnis & Stabilisasi",
    labelEn: "Inflation, Business Cycles & Stabilization",
    defaultChart: "phillips_as_ad",
    relatedIndicators: ["IDN_CPI_YOY", "IDN_UNEMP", "US_CPI_YOY"],
    canonicalSource: { label: "Federal Reserve FRED / NBER Cycles", url: "https://fred.stlouisfed.org/" },
  },
  {
    id: "international_trade",
    jelPrefix: "F1–F2",
    labelId: "Perdagangan Internasional & Globalisasi",
    labelEn: "International Trade & Globalization",
    defaultChart: "trade_comparative_gravity",
    relatedIndicators: ["IDN_EXPORTS", "IDN_IMPORTS", "IDN_CA_GDP"],
    canonicalSource: { label: "WTO / World Bank Trade Data", url: "https://data.worldbank.org/topic/trade" },
  },
  {
    id: "international_finance",
    jelPrefix: "F3–F4",
    labelId: "Kurs, Neraca Pembayaran & Krisis Valas",
    labelEn: "FX, Balance of Payments & Currency Crises",
    defaultChart: "yield_monetary_taylor",
    relatedIndicators: ["FX_USD_IDR", "IDN_FX_RES", "US_FED_RATE"],
    canonicalSource: { label: "BIS / ECB Frankfurter / IMF IFS", url: "https://www.bis.org/statistics/index.htm" },
  },
  {
    id: "financial_economics",
    jelPrefix: "G",
    labelId: "Keuangan, Pasar Modal & Risiko Sistemik",
    labelEn: "Financial Economics & Asset Pricing",
    defaultChart: "finance_capm_option",
    relatedIndicators: ["IDN_BI_RATE", "US_10Y_YIELD", "FX_USD_IDR"],
    canonicalSource: { label: "Journal of Finance / OJK Statistik", url: "https://ideas.repec.org/j/G.html" },
  },
  {
    id: "public_fiscal",
    jelPrefix: "H",
    labelId: "Ekonomi Publik, APBN & Perpajakan",
    labelEn: "Public Economics, Fiscal Policy & Tax",
    defaultChart: "lorenz_kuznets",
    relatedIndicators: ["IDN_DEBT_GDP", "IDN_GDP_YOY"],
    canonicalSource: { label: "IMF Fiscal Monitor / Kemenkeu RI", url: "https://www.imf.org/en/Publications/FM" },
  },
  {
    id: "welfare_education_health",
    jelPrefix: "I",
    labelId: "Kesejahteraan, Ketimpangan & Modal Manusia",
    labelEn: "Welfare, Inequality & Human Capital",
    defaultChart: "lorenz_kuznets",
    relatedIndicators: ["IDN_GDP_YOY", "IDN_UNEMP"],
    canonicalSource: { label: "World Bank Poverty & Inequality Platform", url: "https://pip.worldbank.org/" },
  },
  {
    id: "labor_demographics",
    jelPrefix: "J",
    labelId: "Ketenagakerjaan, Upah & Demografi",
    labelEn: "Labor Economics, Wages & Demographics",
    defaultChart: "phillips_as_ad",
    relatedIndicators: ["IDN_UNEMP", "IDN_CPI_YOY"],
    canonicalSource: { label: "ILOSTAT / BPS Sakernas", url: "https://ilostat.ilo.org/" },
  },
  {
    id: "industrial_org",
    jelPrefix: "L–M",
    labelId: "Organisasi Industri, Persaingan & Regulasi",
    labelEn: "Industrial Organization & Market Structure",
    defaultChart: "game_theory_payoff",
    relatedIndicators: ["IDN_PMI", "IDN_GDP_YOY"],
    canonicalSource: { label: "OECD Competition / RePEc IO", url: "https://ideas.repec.org/j/L.html" },
  },
  {
    id: "growth_development",
    jelPrefix: "O",
    labelId: "Pertumbuhan Ekonomi, Inovasi & Pembangunan",
    labelEn: "Economic Growth, Innovation & Development",
    defaultChart: "solow_growth",
    relatedIndicators: ["IDN_GDP_YOY", "CHN_GDP_YOY", "US_GDP_YOY"],
    canonicalSource: { label: "World Bank WDI / Penn World Table", url: "https://data.worldbank.org/indicator/NY.GDP.MKTP.KD.ZG" },
  },
  {
    id: "resource_environment",
    jelPrefix: "Q",
    labelId: "Komoditas, Energi & Ekonomi Lingkungan",
    labelEn: "Commodities, Energy & Environmental Economics",
    defaultChart: "supply_demand_equilibrium",
    relatedIndicators: ["COM_BRENT", "COM_GOLD"],
    canonicalSource: { label: "World Bank Commodity Pink Sheet / IEA", url: "https://www.worldbank.org/en/research/commodity-markets" },
  },
  {
    id: "urban_spatial_law",
    jelPrefix: "K–R",
    labelId: "Ekonomi Regional, Perkotaan & Kelembagaan",
    labelEn: "Urban, Spatial & Institutional Economics",
    defaultChart: "trade_comparative_gravity",
    relatedIndicators: ["IDN_GDP_YOY", "IDN_PMI"],
    canonicalSource: { label: "World Bank Urban & Regional Data / NBER", url: "https://ideas.repec.org/j/R.html" },
  },
];

export const CHART_ARCHETYPE_LABELS: Record<TheoryChartArchetype, string> = {
  supply_demand_equilibrium: "Keseimbangan Pasar & Surplus (DWL)",
  is_lm_macro: "Keseimbangan IS–LM & Transmisi Makro",
  phillips_as_ad: "Kurva Phillips & Dinamika Inflasi–Output",
  solow_growth: "Akumulasi Kapital & Steady State (Solow)",
  lorenz_kuznets: "Kurva Lorenz / Laffer / Kuznets",
  indifference_production: "Optimasi Utilitas / Isoquant–Budget",
  yield_monetary_taylor: "Reaksi Moneter, Kurva Yield & Paritas",
  game_theory_payoff: "Fungsi Reaksi Duopoli & Ekuilibrium Nash",
  finance_capm_option: "Frontier Efisien Markowitz & CAPM SML",
  trade_comparative_gravity: "PPF Perdagangan & Kurva J Valas",
  business_cycle_impulse: "Impulse Response Function (IRF) Siklus",
  econometric_distribution: "Volatilitas Kondisional & Pita Ekonometrika",
};
