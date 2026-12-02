import {
  CalculationResult,
  calcAnnualizedVolatility,
  calcPearsonCorrelation,
  calcRealInterestRate,
} from "./economicCalculations";

export type CausalLabel =
  | "Established economic mechanism"
  | "Empirical relationship"
  | "Hypothesis"
  | "Unverified relationship";

export type Phase3ModuleId =
  | "P3.01"
  | "P3.02"
  | "P3.03"
  | "P3.04"
  | "P3.05"
  | "P3.06"
  | "P3.07"
  | "P3.08"
  | "P3.09"
  | "P3.10"
  | "P3.11"
  | "P3.12";

export interface Phase3ModuleDefinition {
  moduleId: Phase3ModuleId;
  moduleName: string;
  navSection: string;
  categoryFilter: string;
  primaryIndicatorCode: string;
  supportingCodes: string[];
  description: string;
  economicMechanismSummary: string;
}

export const PHASE3_MODULES: Phase3ModuleDefinition[] = [
  {
    moduleId: "P3.01",
    moduleName: "Macroeconomic Data Center",
    navSection: "data_center",
    categoryFilter: "ALL",
    primaryIndicatorCode: "IDN_CPI_YOY",
    supportingCodes: ["IDN_BI_RATE", "FX_USD_IDR", "IDN_GDP_YOY", "CMDTY_BRENT", "IDN_PMI_MFG"],
    description:
      "Pusat tata kelola data makroekonomi terstandar dengan tracking vintage, revisi, kualitas data 7-dimensi, dan integrasi analitik lintas modul.",
    economicMechanismSummary:
      "Ketersediaan, ketepatan waktu (timeliness), dan konsistensi frekuensi data menjadi prasyarat validitas seluruh analisis dan model proyeksi korporasi.",
  },
  {
    moduleId: "P3.02",
    moduleName: "Inflation & Purchasing Power Intelligence",
    navSection: "inflation",
    categoryFilter: "inflation",
    primaryIndicatorCode: "IDN_CPI_YOY",
    supportingCodes: ["IDN_CORE_CPI_YOY", "IDN_FOOD_CPI_YOY", "IDN_PPI_YOY", "IDN_BI_RATE"],
    description:
      "Analisis inflasi IHK headline, inflasi inti, pangan bergejolak, PPI produsen, daya beli rumah tangga, dan indeks inflasi internal perusahaan.",
    economicMechanismSummary:
      "Kenaikan inflasi produsen (PPI) menekan margin kotor jika pass-through harga jual terbatas, sementara inflasi IHK menggerus daya beli dan memicu pengetatan suku bunga.",
  },
  {
    moduleId: "P3.03",
    moduleName: "Interest Rate & Monetary Policy Intelligence",
    navSection: "interest_rates",
    categoryFilter: "interest_rate",
    primaryIndicatorCode: "IDN_BI_RATE",
    supportingCodes: ["IDN_SBN_10Y", "IDN_SBN_2Y", "USA_FED_RATE", "USA_UST_10Y", "IDN_CPI_YOY"],
    description:
      "Analisis suku bunga kebijakan BI Rate, kurva imbal hasil SBN vs US Treasury, suku bunga riil Fisher Exact, dan biaya pendanaan utang perusahaan.",
    economicMechanismSummary:
      "Perubahan suku bunga kebijakan ditransmisikan melalui biaya bunga utang mengambang (floating-rate debt), spread imbal hasil SBN-UST, dan tingkat diskonto proyek CAPEX.",
  },
  {
    moduleId: "P3.04",
    moduleName: "Foreign Exchange Intelligence",
    navSection: "fx_intelligence",
    categoryFilter: "fx",
    primaryIndicatorCode: "FX_USD_IDR",
    supportingCodes: ["FX_EUR_IDR", "FX_CNY_IDR", "FX_SGD_IDR", "IDN_BI_RATE", "USA_FED_RATE"],
    description:
      "Intelijen nilai tukar USD/IDR dan cross-rates utama (EUR, CNY, SGD), volatilitas historis tahunan, eksposur impor/ekspor, serta strategi hedging.",
    economicMechanismSummary:
      "Depresiasi Rupiah menaikkan biaya bahan baku impor dan beban utang valas secara langsung ke COGS serta neraca, kecuali dilindungi kontrak lindung nilai (hedging).",
  },
  {
    moduleId: "P3.05",
    moduleName: "Commodity & Energy Intelligence",
    navSection: "commodities",
    categoryFilter: "commodity",
    primaryIndicatorCode: "CMDTY_BRENT",
    supportingCodes: ["CMDTY_COAL", "CMDTY_CPO", "CMDTY_GOLD", "CMDTY_COPPER", "IDN_PPI_YOY"],
    description:
      "Pemantauan harga energi dan komoditas strategis (Brent, Batu Bara, CPO, Emas, Tembaga) serta kalkulator dampak biaya pengadaan (procurement) dan logistik.",
    economicMechanismSummary:
      "Lonjakan harga minyak mentah dan energi ditransmisikan langsung melalui biaya bahan bakar, tarif logistik/kargo, dan harga bahan baku turunan petrokimia ke COGS & OPEX.",
  },
  {
    moduleId: "P3.06",
    moduleName: "GDP & Economic Growth Intelligence",
    navSection: "gdp_growth",
    categoryFilter: "gdp",
    primaryIndicatorCode: "IDN_GDP_YOY",
    supportingCodes: ["IDN_CONSUMPTION_YOY", "IDN_INVESTMENT_YOY", "IDN_PMI_MFG", "GLB_GDP_YOY"],
    description:
      "Analisis pertumbuhan PDB riil, konsumsi rumah tangga, pembentukan modal tetap bruto (PMTB), GDP nowcast komposit, dan elastisitas permintaan produk.",
    economicMechanismSummary:
      "Perubahan pertumbuhan konsumsi rumah tangga dan investasi menggerakkan volume penjualan sektoral sesuai elastisitas permintaan terhadap PDB masing-masing industri.",
  },
  {
    moduleId: "P3.07",
    moduleName: "Labor Market & Wage Intelligence",
    navSection: "labor",
    categoryFilter: "labor",
    primaryIndicatorCode: "IDN_WAGE_GROWTH",
    supportingCodes: ["IDN_UNEMPLOYMENT", "IDN_CPI_YOY", "IDN_PMI_MFG", "IDN_GDP_YOY"],
    description:
      "Analisis tingkat pengangguran terbuka (TPT), dinamika upah minimum/industri, Unit Labor Cost (ULC), dan tekanan biaya tenaga kerja terhadap margin operasi.",
    economicMechanismSummary:
      "Pertumbuhan upah nominal yang melampaui pertumbuhan produktivitas menaikkan Unit Labor Cost, memperbesar OPEX tetap, dan menekan operating margin perusahaan padat karya.",
  },
  {
    moduleId: "P3.08",
    moduleName: "Industry Economic Intelligence",
    navSection: "industry",
    categoryFilter: "industry",
    primaryIndicatorCode: "IDN_PMI_MFG",
    supportingCodes: ["IDN_PPI_YOY", "IDN_CPI_YOY", "IDN_GDP_YOY", "CMDTY_COPPER"],
    description:
      "Pemantauan siklus ekspansi/kontraksi manufaktur (PMI), spread harga produsen-konsumen, kekuatan pricing power, dan benchmark ketahanan margin industri.",
    economicMechanismSummary:
      "PMI Manufaktur di atas 50 mencerminkan ekspansi pesanan baru dan utilisasi kapasitas; selisih PPI vs CPI mengukur kemampuan perusahaan meneruskan kenaikan biaya ke harga jual.",
  },
  {
    moduleId: "P3.09",
    moduleName: "Global Economic Intelligence",
    navSection: "global_macro",
    categoryFilter: "global",
    primaryIndicatorCode: "GLB_GDP_YOY",
    supportingCodes: ["USA_GDP_YOY", "CHN_GDP_YOY", "USA_FED_RATE", "FX_USD_IDR", "CMDTY_BRENT"],
    description:
      "Analisis pertumbuhan ekonomi global, Amerika Serikat, Tiongkok, arah likuiditas bank sentral global, dan indeks risiko penularan (contagion) eksternal.",
    economicMechanismSummary:
      "Perlambatan ekonomi Tiongkok dan pengetatan moneter AS menular ke Indonesia melalui melemahnya permintaan ekspor komoditas, arus modal keluar, dan volatilitas nilai tukar.",
  },
  {
    moduleId: "P3.10",
    moduleName: "Economic Forecasting Foundation",
    navSection: "forecasting",
    categoryFilter: "ALL",
    primaryIndicatorCode: "FX_USD_IDR",
    supportingCodes: ["IDN_CPI_YOY", "IDN_BI_RATE", "IDN_GDP_YOY"],
    description:
      "Fondasi peramalan ekonomi berbasis proyeksi tren, identifikasi leading/coincident/lagging indicator, interval ketidakpastian, dan evaluasi error backtest.",
    economicMechanismSummary:
      "Proyeksi indikator makro terukur menyediakan input forward-looking yang terstruktur bagi penyusunan anggaran tahunan, rencana pembelian, dan treasury cash forecasting.",
  },
  {
    moduleId: "P3.11",
    moduleName: "Economic Scenario Analysis",
    navSection: "scenarios",
    categoryFilter: "ALL",
    primaryIndicatorCode: "FX_USD_IDR",
    supportingCodes: ["IDN_BI_RATE", "IDN_CPI_YOY", "CMDTY_BRENT", "IDN_GDP_YOY"],
    description:
      "Pengujian skenario Base, Optimistic, Pessimistic, dan Severe Stress beserta simulasi shock multivariat terhadap ketahanan korporasi.",
    economicMechanismSummary:
      "Simulasi skenario terstruktur memetakan titik kerentanan simultan antara pelemahan permintaan, lonjakan biaya impor, dan kenaikan beban bunga sebelum krisis terjadi.",
  },
  {
    moduleId: "P3.12",
    moduleName: "Macro-to-Financial Impact Foundation",
    navSection: "financial_impact",
    categoryFilter: "ALL",
    primaryIndicatorCode: "IDN_CPI_YOY",
    supportingCodes: ["FX_USD_IDR", "IDN_BI_RATE", "CMDTY_BRENT", "IDN_WAGE_GROWTH", "IDN_GDP_YOY"],
    description:
      "Fondasi pemetaan transmisi makro ke laporan keuangan (Revenue, COGS, OPEX, EBITDA, Cash Flow, Working Capital) tanpa mengubah General Ledger aktual.",
    economicMechanismSummary:
      "Menghubungkan setiap pergerakan variabel makro ke pos akun COA dan profitabilitas secara transparan, terrekonsiliasi, dan terpisah ketat dari pembukuan aktual.",
  },
];

export interface ObservationInput {
  date: string;
  value: number;
  publicationDate?: string | null;
  vintageDate?: string | null;
  revisionNumber?: number;
  isRevised?: boolean;
  validationStatus?: string;
  qualityStatus?: string;
}

export interface DescriptiveAnalysis {
  indicatorCode: string;
  indicatorName: string;
  unit: string;
  frequency: string;
  transformationRule: string;
  latestValue: number | null;
  latestDate: string | null;
  previousValue: number | null;
  previousDate: string | null;
  absoluteChange: number | null;
  percentageChange: number | null;
  yoyChange: number | null;
  momChange: number | null;
  qoqChange: number | null;
  cagrPct: number | null;
  cagrApplicable: boolean;
  historicalTrend: "Naik Signifikan" | "Naik Moderat" | "Stabil / Sideways" | "Turun Moderat" | "Turun Signifikan" | "Data Tidak Cukup";
  trendSlopePerPeriod: number;
  historicalAverage: number | null;
  historicalMin: number | null;
  historicalMax: number | null;
  currentPositionInRangePct: number | null;
  materialityLevel: "Material Tinggi" | "Material Moderat" | "Stabil / Minor" | "Belum Ada Data";
  dataFreshnessDays: number | null;
  dataFreshnessLabel: string;
  revisionCount: number;
  revisionStatusLabel: string;
  observationCount: number;
}

export interface DiagnosticDriverItem {
  category:
    | "Supply-side drivers"
    | "Demand-side drivers"
    | "Monetary drivers"
    | "Fiscal drivers"
    | "External drivers"
    | "Structural drivers"
    | "Seasonal & base-effect factors";
  summary: string;
  classification: "Temporary" | "Structural" | "Mixed";
  causalStatus: CausalLabel;
}

export interface CorrelationPairResult {
  indicatorA: string;
  indicatorB: string;
  pearsonR: number;
  sampleSize: number;
  strengthLabel: string;
  note: string;
}

export interface DiagnosticAnalysis {
  drivers: DiagnosticDriverItem[];
  temporaryVsStructuralNote: string;
  seasonalAndBaseEffectNote: string;
  transmissionMechanisms: string[];
  correlations: CorrelationPairResult[];
  epistemicSeparation: {
    facts: string[];
    statisticalRelationships: string[];
    hypotheses: string[];
    interpretations: string[];
  };
}

export interface PredictiveAnalysis {
  isInterimEstimate: boolean;
  estimateLabel: string;
  historicalTrendDirection: string;
  leadingIndicators: Array<{ code: string; name: string; latestValue: number | null; unit: string; signal: string }>;
  coincidentIndicators: Array<{ code: string; name: string; latestValue: number | null; unit: string; signal: string }>;
  laggingIndicators: Array<{ code: string; name: string; latestValue: number | null; unit: string; signal: string }>;
  baselineProjection: Array<{
    period: string;
    projectedValue: number;
    lowerBand: number;
    upperBand: number;
    isEstimate: true;
  }>;
  forecastAssumptions: string[];
  scenarioAssumptions: Array<{ scenario: string; assumption: string; directionalImpact: string }>;
  confidenceNote: string;
  modelPerformanceNote: string;
}

export type CorporateRoleKey =
  | "CFO"
  | "Finance Manager"
  | "Treasury"
  | "Procurement"
  | "Operations"
  | "Supply Chain"
  | "Sales and Marketing"
  | "Business Owner"
  | "Strategic Management";

export interface PrescriptiveRecommendation {
  role: CorporateRoleKey;
  problemFound: string;
  potentialImpact: string;
  recommendedAction: string;
  rationale: string;
  priority: "Kritis" | "Tinggi" | "Menengah";
  timeHorizon: string;
  monitoringKpi: string;
  actionTrigger: string;
  inactionRisk: string;
}

export interface StrategicDimensionItem {
  dimension:
    | "Business Model Implications"
    | "Competitive Positioning"
    | "Pricing Strategy"
    | "Cost Structure Resilience"
    | "Capital Allocation"
    | "Funding Strategy"
    | "Market Expansion"
    | "Supply Chain Diversification"
    | "Currency Diversification"
    | "Investment Timing"
    | "Strategic Risk";
  assessment: string;
  evidenceBasis: string;
  assumptionUsed: string;
}

export interface UniversalEconomicAnalysis {
  moduleId: Phase3ModuleId;
  moduleName: string;
  generatedAt: string;
  level1Descriptive: DescriptiveAnalysis;
  level2Diagnostic: DiagnosticAnalysis;
  level3Predictive: PredictiveAnalysis;
  level4Prescriptive: PrescriptiveRecommendation[];
  level5Strategic: StrategicDimensionItem[];
}

export interface CrossModuleRelationshipDef {
  id: string;
  fromModule: Phase3ModuleId;
  toModule: Phase3ModuleId;
  chainLabel: string;
  fromIndicatorCode: string;
  toIndicatorCode: string;
  lagPeriods: number;
  causalLabel: CausalLabel;
  transmissionLogic: string;
  businessChain: string;
  evidenceReference: string;
}

export interface EvaluatedCrossModuleLink extends CrossModuleRelationshipDef {
  empiricalCorrelation: number | null;
  sampleSize: number;
  dataAvailability: "Complete" | "Partial" | "Insufficient";
  latestFromValue: string;
  latestToValue: string;
}

export const CROSS_MODULE_RELATIONSHIPS: CrossModuleRelationshipDef[] = [
  {
    id: "XM-01",
    fromModule: "P3.02",
    toModule: "P3.03",
    chainLabel: "Inflation → Interest Rates",
    fromIndicatorCode: "IDN_CPI_YOY",
    toIndicatorCode: "IDN_BI_RATE",
    lagPeriods: 1,
    causalLabel: "Established economic mechanism",
    transmissionLogic:
      "Kenaikan inflasi IHK di atas target sasaran bank sentral mendorong respon pengetatan suku bunga kebijakan (Taylor-type monetary reaction).",
    businessChain: "Inflation → BI Rate → Corporate Debt Cost → Cash Flow",
    evidenceReference: "Mandat Pengendalian Inflasi BI & Exact Fisher Equation",
  },
  {
    id: "XM-02",
    fromModule: "P3.03",
    toModule: "P3.04",
    chainLabel: "Interest Rate Spread → FX USD/IDR",
    fromIndicatorCode: "IDN_BI_RATE",
    toIndicatorCode: "FX_USD_IDR",
    lagPeriods: 1,
    causalLabel: "Empirical relationship",
    transmissionLogic:
      "Penyempitan selisih imbal hasil (BI Rate / SBN 10Y dikurangi Fed Funds / UST 10Y) memengaruhi arus portofolio modal dan tekanan kurs USD/IDR.",
    businessChain: "Interest Rates → FX USD/IDR → Import Material Cost → COGS → EBITDA",
    evidenceReference: "Uncovered Interest Parity (UIP) & JISDOR-SBN Yield Spread",
  },
  {
    id: "XM-03",
    fromModule: "P3.04",
    toModule: "P3.12",
    chainLabel: "FX → Import Cost → Inventory & COGS",
    fromIndicatorCode: "FX_USD_IDR",
    toIndicatorCode: "IDN_PPI_YOY",
    lagPeriods: 1,
    causalLabel: "Established economic mechanism",
    transmissionLogic:
      "Depresiasi Rupiah menaikkan biaya pendaratan (landed cost) bahan baku impor, nilai persediaan, kebutuhan modal kerja, dan harga produsen (PPI).",
    businessChain: "FX → Imported Material Cost → Inventory Value → Working Capital & COGS",
    evidenceReference: "Exchange Rate Pass-Through (ERPT) ke PPI & Struktur COGS Impor Perusahaan",
  },
  {
    id: "XM-04",
    fromModule: "P3.05",
    toModule: "P3.02",
    chainLabel: "Oil & Energy → Logistics & Producer Costs",
    fromIndicatorCode: "CMDTY_BRENT",
    toIndicatorCode: "IDN_PPI_YOY",
    lagPeriods: 1,
    causalLabel: "Established economic mechanism",
    transmissionLogic:
      "Kenaikan harga minyak Brent menaikkan biaya energi pabrik, bahan bakar transportasi/logistik, dan bahan baku petrokimia sebelum merambat ke inflasi konsumen.",
    businessChain: "Oil Price → Energy Cost → Logistics Cost → Product Margin",
    evidenceReference: "Energy Intensity in COGS & Freight Cost Pass-Through",
  },
  {
    id: "XM-05",
    fromModule: "P3.06",
    toModule: "P3.08",
    chainLabel: "GDP & Consumption → Industry Demand",
    fromIndicatorCode: "IDN_CONSUMPTION_YOY",
    toIndicatorCode: "IDN_PMI_MFG",
    lagPeriods: 0,
    causalLabel: "Empirical relationship",
    transmissionLogic:
      "Pertumbuhan konsumsi rumah tangga (~54% PDB Indonesia) menopang pesanan baru manufaktur (PMI) dan volume penjualan sektor hilir.",
    businessChain: "GDP → Consumption → Sales Volume → Revenue",
    evidenceReference: "Demand Elasticity to Real GDP & BPS Household Consumption",
  },
  {
    id: "XM-06",
    fromModule: "P3.07",
    toModule: "P3.08",
    chainLabel: "Labor Cost → OPEX → Operating Margin",
    fromIndicatorCode: "IDN_WAGE_GROWTH",
    toIndicatorCode: "IDN_CORE_CPI_YOY",
    lagPeriods: 2,
    causalLabel: "Hypothesis",
    transmissionLogic:
      "Kenaikan upah industri yang melebihi produktivitas menaikkan biaya tenaga kerja tetap (payroll OPEX) dan dapat memicu second-round inflation.",
    businessChain: "Labor Cost → OPEX → Operating Margin",
    evidenceReference: "Wage-Price Spiral Hypothesis & Share of Labor in Corporate OPEX",
  },
  {
    id: "XM-07",
    fromModule: "P3.09",
    toModule: "P3.05",
    chainLabel: "Global & China Growth → Commodity Demand",
    fromIndicatorCode: "CHN_GDP_YOY",
    toIndicatorCode: "CMDTY_COPPER",
    lagPeriods: 1,
    causalLabel: "Empirical relationship",
    transmissionLogic:
      "Perlambatan ekonomi Tiongkok menekan permintaan logam industri, batu bara, dan komoditas ekspor utama Indonesia.",
    businessChain: "Global / China Growth → Commodity Prices → Export Revenue & Margin",
    evidenceReference: "IMF WEO / World Bank Global Demand Sensitivity",
  },
  {
    id: "XM-08",
    fromModule: "P3.03",
    toModule: "P3.12",
    chainLabel: "Interest Rates → Debt Cost → Cash Flow",
    fromIndicatorCode: "IDN_SBN_10Y",
    toIndicatorCode: "IDN_INVESTMENT_YOY",
    lagPeriods: 2,
    causalLabel: "Established economic mechanism",
    transmissionLogic:
      "Kenaikan biaya dana (cost of debt) meningkatkan beban bunga fasilitas pinjaman mengambang, menekan arus kas bebas dan menunda ekspansi CAPEX.",
    businessChain: "Interest Rates → Debt Cost → Cash Flow & Investment Timing",
    evidenceReference: "Corporate Floating-Rate Debt Schedule & Interest Coverage Ratio",
  },
];

function roundVal(val: number, decimals = 4): number {
  const f = Math.pow(10, decimals);
  return Math.round((val + Number.EPSILON) * f) / f;
}

function isRateOrSpreadIndicator(unit: string, category: string): boolean {
  const u = unit.toLowerCase();
  return (
    category === "interest_rate" ||
    u.includes("% yoy") ||
    u === "%" ||
    u.includes("bps") ||
    u.includes("pp")
  );
}

/**
 * Level 1 Descriptive Analysis respecting strict Phase 3 Section 8 rules:
 * never blindly apply percentage growth rates to already-percentage rates or zero/negative baselines.
 */
export function computeDescriptiveAnalysis(params: {
  indicatorCode: string;
  indicatorName: string;
  unit: string;
  frequency: string;
  category: string;
  observations: ObservationInput[];
  referenceDate?: Date;
}): DescriptiveAnalysis {
  const sorted = [...params.observations]
    .filter((o) => Number.isFinite(o.value))
    .sort((a, b) => a.date.localeCompare(b.date));

  const n = sorted.length;
  const latest = n >= 1 ? sorted[n - 1] : null;
  const prev = n >= 2 ? sorted[n - 2] : null;
  const rateLike = isRateOrSpreadIndicator(params.unit, params.category);

  const absChange =
    latest && prev ? roundVal(latest.value - prev.value, 4) : null;

  // For interest rates / % YoY indicators, percentage growth on a % number is misleading;
  // use percentage change only for positive levels (FX, commodities, indices).
  const pctChange =
    !rateLike && latest && prev && prev.value > 0
      ? roundVal(((latest.value / prev.value) - 1) * 100, 4)
      : null;

  // Frequency-aware YoY, MoM, QoQ
  const freq = params.frequency.toLowerCase();
  let yoyChange: number | null = null;
  let momChange: number | null = null;
  let qoqChange: number | null = null;

  if (latest && prev) {
    if (freq === "monthly") {
      if (rateLike) {
        momChange = absChange; // in percentage points
        if (n >= 13) {
          yoyChange = roundVal(latest.value - sorted[n - 13].value, 4);
        }
      } else {
        if (prev.value > 0) momChange = roundVal(((latest.value / prev.value) - 1) * 100, 4);
        if (n >= 13 && sorted[n - 13].value > 0) {
          yoyChange = roundVal(((latest.value / sorted[n - 13].value) - 1) * 100, 4);
        }
      }
      if (n >= 4) {
        qoqChange = rateLike
          ? roundVal(latest.value - sorted[n - 4].value, 4)
          : sorted[n - 4].value > 0
          ? roundVal(((latest.value / sorted[n - 4].value) - 1) * 100, 4)
          : null;
      }
    } else if (freq === "quarterly") {
      qoqChange = rateLike
        ? absChange
        : prev.value > 0
        ? roundVal(((latest.value / prev.value) - 1) * 100, 4)
        : null;
      if (n >= 5) {
        yoyChange = rateLike
          ? roundVal(latest.value - sorted[n - 5].value, 4)
          : sorted[n - 5].value > 0
          ? roundVal(((latest.value / sorted[n - 5].value) - 1) * 100, 4)
          : null;
      }
    } else {
      // daily/weekly/annual fallback
      if (n >= 2) {
        yoyChange = rateLike
          ? absChange
          : prev.value > 0
          ? roundVal(((latest.value / prev.value) - 1) * 100, 4)
          : null;
      }
    }
  }

  // CAGR only applicable for non-rate positive level series spanning >= 1 year
  const periodsPerYear = freq === "quarterly" ? 4 : freq === "annual" ? 1 : 12;
  const yearsSpanned = n > 1 ? (n - 1) / periodsPerYear : 0;
  const cagrApplicable = !rateLike && yearsSpanned >= 1 && n >= 2 && sorted[0].value > 0 && (latest?.value ?? 0) > 0;
  const cagrPct =
    cagrApplicable && latest
      ? roundVal((Math.pow(latest.value / sorted[0].value, 1 / yearsSpanned) - 1) * 100, 4)
      : null;

  const vals = sorted.map((s) => s.value);
  const avg = n > 0 ? roundVal(vals.reduce((s, v) => s + v, 0) / n, 4) : null;
  const minVal = n > 0 ? Math.min(...vals) : null;
  const maxVal = n > 0 ? Math.max(...vals) : null;
  const rangePos =
    latest && minVal !== null && maxVal !== null && maxVal > minVal
      ? roundVal(((latest.value - minVal) / (maxVal - minVal)) * 100, 2)
      : latest
      ? 50
      : null;

  // Linear regression slope on recent window
  let slope = 0;
  if (n >= 3) {
    const window = vals.slice(-Math.min(12, n));
    const m = window.length;
    const meanX = (m - 1) / 2;
    const meanY = window.reduce((s, v) => s + v, 0) / m;
    let num = 0;
    let den = 0;
    for (let i = 0; i < m; i++) {
      num += (i - meanX) * (window[i] - meanY);
      den += (i - meanX) * (i - meanX);
    }
    slope = den > 0 ? roundVal(num / den, 4) : 0;
  }

  const relMove =
    absChange !== null && avg && Math.abs(avg) > 0 ? Math.abs(absChange / avg) : 0;
  let historicalTrend: DescriptiveAnalysis["historicalTrend"] = "Data Tidak Cukup";
  if (n >= 3 && avg !== null) {
    const normSlope = Math.abs(avg) > 0 ? slope / Math.abs(avg) : slope;
    if (normSlope > 0.015) historicalTrend = "Naik Signifikan";
    else if (normSlope > 0.003) historicalTrend = "Naik Moderat";
    else if (normSlope < -0.015) historicalTrend = "Turun Signifikan";
    else if (normSlope < -0.003) historicalTrend = "Turun Moderat";
    else historicalTrend = "Stabil / Sideways";
  }

  let materialityLevel: DescriptiveAnalysis["materialityLevel"] = "Belum Ada Data";
  if (absChange !== null) {
    if (relMove >= 0.05 || (rateLike && Math.abs(absChange) >= 0.5)) {
      materialityLevel = "Material Tinggi";
    } else if (relMove >= 0.015 || (rateLike && Math.abs(absChange) >= 0.15)) {
      materialityLevel = "Material Moderat";
    } else {
      materialityLevel = "Stabil / Minor";
    }
  }

  const refDate = params.referenceDate ?? new Date();
  let freshnessDays: number | null = null;
  let freshnessLabel = "Tidak Tersedia";
  if (latest) {
    const obsTs = new Date(`${latest.date}T00:00:00Z`).getTime();
    if (!Number.isNaN(obsTs)) {
      freshnessDays = Math.max(0, Math.round((refDate.getTime() - obsTs) / 86400000));
      freshnessLabel =
        freshnessDays <= 45
          ? `Terkini (${freshnessDays} hari dari observasi terakhir)`
          : freshnessDays <= 105
          ? `Lag Publikasi Normal (${freshnessDays} hari)`
          : `Perlu Pembaruan (${freshnessDays} hari)`;
    }
  }

  const revisionCount = sorted.filter((s) => s.isRevised || (s.revisionNumber ?? 0) > 0).length;
  const revisionStatusLabel =
    revisionCount > 0
      ? `Terevisi (${revisionCount} titik mengalami revisi vintage)`
      : "Original Vintage (Belum Ada Revisi)";

  return {
    indicatorCode: params.indicatorCode,
    indicatorName: params.indicatorName,
    unit: params.unit,
    frequency: params.frequency,
    transformationRule: rateLike
      ? "Selisih poin persentase (pp / bps) — transformasi rasio pertumbuhan tidak diterapkan pada indikator berbasis persentase."
      : "Perubahan level (%) MoM / QoQ / YoY & CAGR berbasis level positif.",
    latestValue: latest?.value ?? null,
    latestDate: latest?.date ?? null,
    previousValue: prev?.value ?? null,
    previousDate: prev?.date ?? null,
    absoluteChange: absChange,
    percentageChange: pctChange,
    yoyChange,
    momChange,
    qoqChange,
    cagrPct,
    cagrApplicable,
    historicalTrend,
    trendSlopePerPeriod: slope,
    historicalAverage: avg,
    historicalMin: minVal,
    historicalMax: maxVal,
    currentPositionInRangePct: rangePos,
    materialityLevel,
    dataFreshnessDays: freshnessDays,
    dataFreshnessLabel: freshnessLabel,
    revisionCount,
    revisionStatusLabel,
    observationCount: n,
  };
}

// ============================================================================
// DOMAIN CALCULATORS FOR MODULES 05–09 (Completes PH3-M5-9)
// ============================================================================

export interface CommodityProcurementResult {
  energyPriceChangePct: number;
  coalPriceChangePct: number;
  cpoPriceChangePct: number;
  copperPriceChangePct: number;
  weightedProcurementInflationPct: number;
  cogsImpactIdr: number;
  logisticsOpexImpactIdr: number;
  totalMarginImpactBps: number;
}

export function calcCommodityProcurementImpact(params: {
  baselineCogsIdr: number;
  baselineLogisticsIdr: number;
  baselineRevenueIdr: number;
  energyShareOfCogsPct: number;
  brentChangePct: number;
  coalChangePct: number;
  cpoChangePct: number;
  copperChangePct: number;
  energyMixWeightPct?: number;
  metalAgriMixWeightPct?: number;
}): CalculationResult<CommodityProcurementResult> {
  const energyW = (params.energyMixWeightPct ?? 60) / 100;
  const metalAgriW = 1 - energyW;
  const energyComp = params.brentChangePct * 0.65 + params.coalChangePct * 0.35;
  const materialComp = params.cpoChangePct * 0.5 + params.copperChangePct * 0.5;

  const weightedProcInflationPct = roundVal(energyComp * energyW + materialComp * metalAgriW, 4);
  const cogsImpactIdr = Math.round(
    params.baselineCogsIdr * (params.energyShareOfCogsPct / 100) * (energyComp / 100) +
      params.baselineCogsIdr * 0.15 * (materialComp / 100)
  );
  const logisticsOpexImpactIdr = Math.round(
    params.baselineLogisticsIdr * (params.brentChangePct * 0.55 / 100)
  );
  const totalMarginImpactBps =
    params.baselineRevenueIdr > 0
      ? roundVal(-((cogsImpactIdr + logisticsOpexImpactIdr) / params.baselineRevenueIdr) * 10000, 2)
      : 0;

  return {
    formulaName: "Commodity Procurement & Logistics Cost Impact",
    formulaExpression:
      "Delta_COGS = COGS * Share_Energy * %Delta_Energy + COGS * 0.15 * %Delta_Materials; Delta_Logistics = Logistics * 0.55 * %Delta_Brent",
    inputs: { ...params },
    unit: "IDR / bps",
    period: "12M Projected Impact",
    output: {
      energyPriceChangePct: roundVal(energyComp, 2),
      coalPriceChangePct: roundVal(params.coalChangePct, 2),
      cpoPriceChangePct: roundVal(params.cpoChangePct, 2),
      copperPriceChangePct: roundVal(params.copperChangePct, 2),
      weightedProcurementInflationPct: weightedProcInflationPct,
      cogsImpactIdr,
      logisticsOpexImpactIdr,
      totalMarginImpactBps,
    },
    methodology: "Multi-Commodity Procurement Basket & Fuel Freight Transmission",
    version: "1.0.0",
    validationStatus: "validated",
  };
}

export interface GdpNowcastResult {
  compositeNowcastGdpPct: number;
  consumptionContributionPp: number;
  investmentContributionPp: number;
  pmiSignalAdjustmentPp: number;
  projectedRevenueGrowthPct: number;
  projectedRevenueDeltaIdr: number;
}

export function calcGdpNowcastAndDemand(params: {
  consumptionGrowthPct: number;
  investmentGrowthPct: number;
  pmiManufacturing: number;
  globalGdpPct: number;
  baselineRevenueIdr: number;
  demandGdpElasticity: number;
}): CalculationResult<GdpNowcastResult> {
  const consumptionContributionPp = roundVal(params.consumptionGrowthPct * 0.54, 4);
  const investmentContributionPp = roundVal(params.investmentGrowthPct * 0.31, 4);
  const netExportGlobalProxyPp = roundVal(params.globalGdpPct * 0.15, 4);
  const pmiAdj = roundVal((params.pmiManufacturing - 50) * 0.08, 4);
  const compositeNowcastGdpPct = roundVal(
    consumptionContributionPp + investmentContributionPp + netExportGlobalProxyPp + pmiAdj,
    2
  );
  const baselineTrendGdp = 5.0;
  const gdpDelta = compositeNowcastGdpPct - baselineTrendGdp;
  const projectedRevenueGrowthPct = roundVal(gdpDelta * params.demandGdpElasticity, 2);
  const projectedRevenueDeltaIdr = Math.round(
    params.baselineRevenueIdr * (projectedRevenueGrowthPct / 100)
  );

  return {
    formulaName: "Composite GDP Nowcast & Demand Elasticity",
    formulaExpression:
      "GDP_Nowcast = 0.54*C + 0.31*I + 0.15*Global_GDP + 0.08*(PMI - 50)",
    inputs: { ...params },
    unit: "% YoY / IDR",
    period: "Current Quarter Nowcast (ESTIMASI SEMENTARA)",
    output: {
      compositeNowcastGdpPct,
      consumptionContributionPp,
      investmentContributionPp,
      pmiSignalAdjustmentPp: pmiAdj,
      projectedRevenueGrowthPct,
      projectedRevenueDeltaIdr,
    },
    methodology: "Expenditure-Weighted GDP Nowcast & Corporate Revenue Elasticity",
    version: "1.0.0",
    validationStatus: "validated",
  };
}

export interface UnitLaborCostResult {
  nominalWageGrowthPct: number;
  realWageGrowthPct: number;
  unitLaborCostGrowthPct: number;
  laborTightnessSignal: "Ketat (Tight)" | "Seimbang (Balanced)" | "Longgar (Slack)";
  annualPayrollImpactIdr: number;
  operatingMarginImpactBps: number;
}

export function calcUnitLaborCostImpact(params: {
  nominalWageGrowthPct: number;
  cpiInflationPct: number;
  unemploymentRatePct: number;
  productivityGrowthPct: number;
  baselinePayrollIdr: number;
  baselineRevenueIdr: number;
}): CalculationResult<UnitLaborCostResult> {
  const realWageGrowthPct = roundVal(params.nominalWageGrowthPct - params.cpiInflationPct, 2);
  const unitLaborCostGrowthPct = roundVal(
    params.nominalWageGrowthPct - params.productivityGrowthPct,
    2
  );
  const laborTightnessSignal =
    params.unemploymentRatePct < 4.7
      ? "Ketat (Tight)"
      : params.unemploymentRatePct <= 5.5
      ? "Seimbang (Balanced)"
      : "Longgar (Slack)";
  const annualPayrollImpactIdr = Math.round(
    params.baselinePayrollIdr * (unitLaborCostGrowthPct / 100)
  );
  const operatingMarginImpactBps =
    params.baselineRevenueIdr > 0
      ? roundVal(-(annualPayrollImpactIdr / params.baselineRevenueIdr) * 10000, 2)
      : 0;

  return {
    formulaName: "Unit Labor Cost (ULC) & Payroll Margin Impact",
    formulaExpression:
      "ULC_Growth = Wage_Growth - Productivity_Growth; Payroll_Impact = Payroll * ULC_Growth",
    inputs: { ...params },
    unit: "% / IDR / bps",
    period: "12M Rolling",
    output: {
      nominalWageGrowthPct: roundVal(params.nominalWageGrowthPct, 2),
      realWageGrowthPct,
      unitLaborCostGrowthPct,
      laborTightnessSignal,
      annualPayrollImpactIdr,
      operatingMarginImpactBps,
    },
    methodology: "Productivity-Adjusted Unit Labor Cost & Phillips Tightness Indicator",
    version: "1.0.0",
    validationStatus: "validated",
  };
}

export interface IndustryBenchmarkResult {
  pmiCyclePhase: "Ekspansi Kuat" | "Ekspansi Moderat" | "Kontraksi Ringan" | "Kontraksi Dalam";
  ppiCpiMarginSpreadPp: number;
  pricingPowerStatus: "Margin Squeeze Risk" | "Pricing Power Terjaga";
  estimatedGrossMarginPressureBps: number;
  companyMarginVsThresholdPp: number;
}

export function calcIndustryMarginAndBenchmark(params: {
  pmiValue: number;
  ppiYoYPct: number;
  cpiYoYPct: number;
  companyPassThroughPct: number;
  companyEbitdaMarginPct: number;
  sectorBenchmarkMarginPct?: number;
}): CalculationResult<IndustryBenchmarkResult> {
  const pmiCyclePhase =
    params.pmiValue >= 52.5
      ? "Ekspansi Kuat"
      : params.pmiValue >= 50
      ? "Ekspansi Moderat"
      : params.pmiValue >= 48
      ? "Kontraksi Ringan"
      : "Kontraksi Dalam";

  const ppiCpiSpread = roundVal(params.ppiYoYPct - params.cpiYoYPct, 2);
  const unpassedCostPct = Math.max(0, ppiCpiSpread) * (1 - params.companyPassThroughPct / 100);
  const estimatedGrossMarginPressureBps = roundVal(-unpassedCostPct * 100, 1);
  const benchmark = params.sectorBenchmarkMarginPct ?? 18.0;

  return {
    formulaName: "Industry Cycle & PPI-CPI Margin Squeeze Analyzer",
    formulaExpression:
      "Margin_Spread = PPI_YoY - CPI_YoY; Unpassed_Cost = max(0, Spread) * (1 - PassThrough)",
    inputs: { ...params },
    unit: "pp / bps",
    period: "Current Sector Cycle",
    output: {
      pmiCyclePhase,
      ppiCpiMarginSpreadPp: ppiCpiSpread,
      pricingPowerStatus: ppiCpiSpread > 0.3 ? "Margin Squeeze Risk" : "Pricing Power Terjaga",
      estimatedGrossMarginPressureBps,
      companyMarginVsThresholdPp: roundVal(params.companyEbitdaMarginPct - benchmark, 2),
    },
    methodology: "Manufacturing PMI Regime & Upstream-Downstream Price Transmission",
    version: "1.0.0",
    validationStatus: "validated",
  };
}

export interface GlobalContagionResult {
  weightedPartnerGdpPct: number;
  policyRateDifferentialPp: number;
  contagionRiskScore: number; // 0 to 100 based strictly on real observable spreads/growth
  contagionRegime: "Rendah / Suportif" | "Waspada Moderat" | "Tinggi / Risk-Off";
  externalDemandSignal: string;
}

export function calcGlobalContagionIndex(params: {
  usGdpPct: number;
  chinaGdpPct: number;
  globalGdpPct: number;
  biRatePct: number;
  fedRatePct: number;
  fxVolatilityPct: number;
}): CalculationResult<GlobalContagionResult> {
  const weightedPartnerGdpPct = roundVal(
    params.chinaGdpPct * 0.45 + params.usGdpPct * 0.30 + params.globalGdpPct * 0.25,
    2
  );
  const policyRateDiff = roundVal(params.biRatePct - params.fedRatePct, 2);

  // Quantitative contagion stress index derived strictly from observable inputs
  const growthGapRisk = Math.max(0, 4.0 - weightedPartnerGdpPct) * 18;
  const rateSpreadRisk = Math.max(0, 2.0 - policyRateDiff) * 15;
  const volRisk = Math.min(40, params.fxVolatilityPct * 2.5);
  const score = roundVal(Math.min(100, Math.max(5, growthGapRisk + rateSpreadRisk + volRisk)), 1);

  const contagionRegime =
    score >= 60 ? "Tinggi / Risk-Off" : score >= 32 ? "Waspada Moderat" : "Rendah / Suportif";

  return {
    formulaName: "Global Contagion & External Spillover Index",
    formulaExpression:
      "Partner_GDP = 0.45*CHN + 0.30*USA + 0.25*GLB; Spread = BI_Rate - Fed_Rate",
    inputs: { ...params },
    unit: "score (0-100) / pp",
    period: "Current External Window",
    output: {
      weightedPartnerGdpPct,
      policyRateDifferentialPp: policyRateDiff,
      contagionRiskScore: score,
      contagionRegime,
      externalDemandSignal:
        weightedPartnerGdpPct >= 3.3
          ? "Permintaan eksternal stabil menopang ekspor komoditas & manufaktur"
          : "Perlambatan mitra dagang berisiko menekan volume ekspor & harga komoditas",
    },
    methodology: "Trade-Weighted Partner Growth & Monetary Policy Differential Risk",
    version: "1.0.0",
    validationStatus: "validated",
  };
}

/**
 * Evaluate Cross-Module Relationships with live empirical Pearson correlation
 */
export function evaluateCrossModuleLinks(
  seriesByCode: Record<string, Array<{ date: string; value: number }>>,
  filterModuleId?: Phase3ModuleId
): EvaluatedCrossModuleLink[] {
  const rels = filterModuleId
    ? CROSS_MODULE_RELATIONSHIPS.filter(
        (r) => r.fromModule === filterModuleId || r.toModule === filterModuleId
      )
    : CROSS_MODULE_RELATIONSHIPS;

  return rels.map((rel) => {
    const sA = seriesByCode[rel.fromIndicatorCode] ?? [];
    const sB = seriesByCode[rel.toIndicatorCode] ?? [];
    const latestA = sA[sA.length - 1];
    const latestB = sB[sB.length - 1];

    // Apply lag offset safely without look-ahead
    const valsA = sA.map((p) => p.value);
    const valsB = sB.map((p) => p.value);
    let alignedA = valsA;
    let alignedB = valsB;
    if (rel.lagPeriods > 0 && valsA.length > rel.lagPeriods && valsB.length > rel.lagPeriods) {
      alignedA = valsA.slice(0, valsA.length - rel.lagPeriods);
      alignedB = valsB.slice(rel.lagPeriods);
    }

    const n = Math.min(alignedA.length, alignedB.length);
    const corrRes = n >= 4 ? calcPearsonCorrelation(alignedA, alignedB, `lag-${rel.lagPeriods}`) : null;

    const availability: EvaluatedCrossModuleLink["dataAvailability"] =
      sA.length >= 6 && sB.length >= 6
        ? "Complete"
        : sA.length > 0 && sB.length > 0
        ? "Partial"
        : "Insufficient";

    return {
      ...rel,
      empiricalCorrelation: corrRes ? corrRes.output : null,
      sampleSize: n,
      dataAvailability: availability,
      latestFromValue: latestA ? `${roundVal(latestA.value, 2)} (${latestA.date})` : "N/A",
      latestToValue: latestB ? `${roundVal(latestB.value, 2)} (${latestB.date})` : "N/A",
    };
  });
}

// ============================================================================
// UNIVERSAL 5-LEVEL ECONOMIC ANALYSIS BUILDER (P3.01 - P3.12)
// ============================================================================

export function buildUniversalModuleAnalysis(params: {
  moduleDef: Phase3ModuleDefinition;
  seriesByCode: Record<string, ObservationInput[]>;
  indicatorMetaByCode: Record<
    string,
    { name: string; unit: string; frequency: string; category: string; sourceCode: string; isLeading: boolean }
  >;
  companyContext?: {
    name: string;
    industry: string;
    annualRevenueIdr: number;
    ebitdaMarginPct: number;
    totalDebtIdr: number;
    importCostSharePct: number;
    usdRevenueSharePct: number;
    energyShareOfCogsPct: number;
    laborShareOfOpexPct: number;
    fxHedgeRatioPct: number;
    floatingRateDebtIdr: number;
  };
}): UniversalEconomicAnalysis {
  const { moduleDef, seriesByCode, indicatorMetaByCode, companyContext } = params;
  const primaryCode = moduleDef.primaryIndicatorCode;
  const primaryMeta = indicatorMetaByCode[primaryCode] ?? {
    name: moduleDef.moduleName,
    unit: "%",
    frequency: "monthly",
    category: moduleDef.categoryFilter,
    sourceCode: "INTERNAL",
    isLeading: false,
  };
  const primaryObs = seriesByCode[primaryCode] ?? [];

  const level1 = computeDescriptiveAnalysis({
    indicatorCode: primaryCode,
    indicatorName: primaryMeta.name,
    unit: primaryMeta.unit,
    frequency: primaryMeta.frequency,
    category: primaryMeta.category,
    observations: primaryObs,
  });

  // Compute correlations with supporting codes
  const correlations: CorrelationPairResult[] = [];
  const pVals = primaryObs.map((o) => o.value);
  for (const supCode of moduleDef.supportingCodes) {
    if (supCode === primaryCode) continue;
    const supVals = (seriesByCode[supCode] ?? []).map((o) => o.value);
    const res = calcPearsonCorrelation(pVals, supVals, "Historical");
    const r = res.output;
    const absR = Math.abs(r);
    const strengthLabel =
      res.validationStatus === "insufficient_data"
        ? "Data belum cukup"
        : absR >= 0.7
        ? "Korelasi Kuat"
        : absR >= 0.4
        ? "Korelasi Moderat"
        : "Korelasi Lemah";
    correlations.push({
      indicatorA: primaryCode,
      indicatorB: supCode,
      pearsonR: r,
      sampleSize: Math.min(pVals.length, supVals.length),
      strengthLabel,
      note: "Hubungan statistik Pearson; korelasi tidak otomatis membuktikan hubungan sebab-akibat langsung.",
    });
  }

  const cpiLatest = (seriesByCode["IDN_CPI_YOY"] ?? []).slice(-1)[0]?.value ?? 2.76;
  const biLatest = (seriesByCode["IDN_BI_RATE"] ?? []).slice(-1)[0]?.value ?? 5.0;
  const fxSeries = (seriesByCode["FX_USD_IDR"] ?? []).map((o) => o.value);
  const fxVol = calcAnnualizedVolatility(fxSeries, 12, "24M");
  const realRate = calcRealInterestRate(biLatest, cpiLatest, "Latest");

  const deltaDesc =
    level1.absoluteChange !== null
      ? `${level1.absoluteChange >= 0 ? "+" : ""}${level1.absoluteChange.toFixed(2)} ${level1.unit}`
      : "belum tersedia";

  const level2: DiagnosticAnalysis = {
    drivers: buildDriversForModule(moduleDef.moduleId, level1),
    temporaryVsStructuralNote:
      Math.abs(level1.trendSlopePerPeriod) > 0.02
        ? `Pergerakan ${primaryCode} menunjukkan kemiringan tren berkelanjutan (slope ${level1.trendSlopePerPeriod}/periode), mengindikasikan komponen struktural/siklikal yang perlu dipantau melampaui fluktuasi satu bulan.`
        : `Perubahan terkini (${deltaDesc}) relatif dekat dengan rata-rata historis (${level1.historicalAverage?.toFixed(2) ?? "—"} ${level1.unit}), sehingga lebih condong mencerminkan variasi musiman atau temporer.`,
    seasonalAndBaseEffectNote:
      level1.yoyChange !== null && level1.momChange !== null
        ? `Perbandingan YoY (${level1.yoyChange >= 0 ? "+" : ""}${level1.yoyChange.toFixed(2)}) terhadap MoM/QoQ (${level1.momChange >= 0 ? "+" : ""}${level1.momChange.toFixed(2)}) memisahkan faktor base-effect tahun sebelumnya dari momentum beruntun periode berjalan.`
        : "Evaluasi base-effect tahunan membandingkan level aktual terhadap basis periode sama tahun sebelumnya.",
    transmissionMechanisms: [
      moduleDef.economicMechanismSummary,
      `Suku bunga riil BI (Fisher Exact) berada di ${realRate.output.toFixed(2)}% dan volatilitas USD/IDR tahunan tercatat ${fxVol.output.toFixed(2)}%.`,
    ],
    correlations,
    epistemicSeparation: {
      facts: [
        `Observasi terakhir ${primaryMeta.name} (${primaryCode}) tercatat ${level1.latestValue ?? "—"} ${level1.unit} pada ${level1.latestDate ?? "—"} (sebelumnya ${level1.previousValue ?? "—"} ${level1.unit}).`,
        `Rentang historis observasi berada di antara minimum ${level1.historicalMin ?? "—"} dan maksimum ${level1.historicalMax ?? "—"} ${level1.unit} dengan rata-rata ${level1.historicalAverage ?? "—"}.`,
        `Status revisi: ${level1.revisionStatusLabel}.`,
      ],
      statisticalRelationships: correlations.map(
        (c) =>
          `Korelasi historis ${c.indicatorA} vs ${c.indicatorB}: r = ${c.pearsonR.toFixed(2)} (${c.strengthLabel}, n = ${c.sampleSize}).`
      ),
      hypotheses: [
        `Jika tekanan pada ${primaryCode} bertahan lebih dari 2 kuartal, biaya input atau biaya dana perusahaan diperkirakan menyesuaikan secara bertahap sesuai jeda transmisi (lag 1–2 periode).`,
      ],
      interpretations: [
        `Posisi saat ini berada di persentil ${level1.currentPositionInRangePct ?? 50}% dari rentang historis (${level1.materialityLevel}), sehingga manajemen perlu mengkalibrasi batas toleransi anggaran dan lindung nilai.`,
      ],
    },
  };

  // Level 3 Predictive (Explicit ESTIMASI SEMENTARA baseline damped projection)
  const lastVal = level1.latestValue ?? 0;
  const dampedSlope = level1.trendSlopePerPeriod * 0.65;
  const stdBand =
    level1.historicalMax !== null && level1.historicalMin !== null
      ? Math.max(Math.abs(lastVal) * 0.02, (level1.historicalMax - level1.historicalMin) * 0.18)
      : Math.abs(lastVal) * 0.03;

  const baselineProjection = [1, 2, 3].map((step) => {
    const proj = roundVal(lastVal + dampedSlope * step, 4);
    const width = roundVal(stdBand * Math.sqrt(step), 4);
    return {
      period: `T+${step} (${level1.frequency})`,
      projectedValue: proj,
      lowerBand: roundVal(proj - width, 4),
      upperBand: roundVal(proj + width, 4),
      isEstimate: true as const,
    };
  });

  const classifyByLead = (targetLead: boolean, isLag = false) =>
    [primaryCode, ...moduleDef.supportingCodes]
      .filter((code) => {
        const m = indicatorMetaByCode[code];
        if (!m) return false;
        if (isLag) return !m.isLeading && code !== primaryCode;
        return m.isLeading === targetLead;
      })
      .slice(0, 4)
      .map((code) => {
        const m = indicatorMetaByCode[code];
        const pts = seriesByCode[code] ?? [];
        const lv = pts[pts.length - 1]?.value ?? null;
        const pv = pts[pts.length - 2]?.value ?? lv;
        const sig =
          lv !== null && pv !== null
            ? lv > pv
              ? "Meningkat"
              : lv < pv
              ? "Menurun"
              : "Mendatar"
            : "Belum Ada Data";
        return { code, name: m.name, latestValue: lv, unit: m.unit, signal: sig };
      });

  const level3: PredictiveAnalysis = {
    isInterimEstimate: true,
    estimateLabel: "ESTIMASI SEMENTARA (Baseline Damped Trend Projection Phase 3)",
    historicalTrendDirection: `${level1.historicalTrend} (slope ${level1.trendSlopePerPeriod}/periode)`,
    leadingIndicators: classifyByLead(true),
    coincidentIndicators: classifyByLead(false, false).slice(0, 3),
    laggingIndicators: classifyByLead(false, true),
    baselineProjection,
    forecastAssumptions: [
      "Tidak ada guncangan kebijakan fiskal/moneter mendadak di luar tren historis 12 periode terakhir.",
      "Proyeksi menggunakan peredaman tren (damped linear slope faktor 0.65) dengan pita ketidakpastian bertumbuh sebanding akar horizon.",
    ],
    scenarioAssumptions: [
      {
        scenario: "Base Case",
        assumption: "Tren moderat berlanjut tanpa disrupsi eksternal baru.",
        directionalImpact: `Proyeksi di kisaran ${baselineProjection[2]?.projectedValue ?? lastVal} ${level1.unit}.`,
      },
      {
        scenario: "Upside / Suportif",
        assumption: "Tekanan biaya mereda dan permintaan domestik tetap ekspansif.",
        directionalImpact: "Ruang perbaikan margin dan efisiensi biaya pendanaan.",
      },
      {
        scenario: "Downside / Stres",
        assumption: "Eskalasi biaya energi/kurs atau pengetatan suku bunga lebih tinggi.",
        directionalImpact: "Kenaikan COGS, beban bunga, dan tekanan modal kerja.",
      },
    ],
    confidenceNote:
      "Pita proyeksi merupakan estimasi rentang sementara berbasis dispersi historis. Untuk ekonometrika penuh (ARIMA/VAR/Ensemble + Walk-Forward Backtest), gunakan Module 10 Forecasting Engine.",
    modelPerformanceNote:
      "Status Model Phase 3: Baseline Trend Projection (ESTIMASI SEMENTARA); validasi RMSE/MAPE multivariat penuh berada pada fondasi Module P3.10.",
  };

  // Level 4 Prescriptive across all 9 mandatory functional roles
  const level4 = buildPrescriptiveBy9Roles(moduleDef.moduleId, level1, companyContext);

  // Level 5 Strategic across all 11 dimensions
  const level5 = buildStrategic11Dimensions(moduleDef.moduleId, level1, companyContext);

  return {
    moduleId: moduleDef.moduleId,
    moduleName: moduleDef.moduleName,
    generatedAt: new Date().toISOString(),
    level1Descriptive: level1,
    level2Diagnostic: level2,
    level3Predictive: level3,
    level4Prescriptive: level4,
    level5Strategic: level5,
  };
}

function buildDriversForModule(
  moduleId: Phase3ModuleId,
  l1: DescriptiveAnalysis
): DiagnosticDriverItem[] {
  const baseUnit = `${l1.latestValue ?? "—"} ${l1.unit}`;
  return [
    {
      category: "Supply-side drivers",
      summary: `Tekanan biaya produsen (PPI), harga input energi global, dan ketersediaan rantai pasok memengaruhi struktur biaya pada modul ${moduleId} (posisi indikator utama: ${baseUnit}).`,
      classification: "Mixed",
      causalStatus: "Established economic mechanism",
    },
    {
      category: "Demand-side drivers",
      summary:
        "Kekuatan konsumsi rumah tangga, permintaan ekspor, serta ekspansi pesanan baru manufaktur (PMI) menentukan daya serap pasar terhadap penyesuaian harga.",
      classification: "Mixed",
      causalStatus: "Empirical relationship",
    },
    {
      category: "Monetary drivers",
      summary:
        "Arah suku bunga acuan BI Rate, likuiditas perbankan, dan stance bank sentral global memengaruhi biaya kredit dan ekspektasi inflasi.",
      classification: "Structural",
      causalStatus: "Established economic mechanism",
    },
    {
      category: "Fiscal drivers",
      summary:
        "Kebijakan subsidi energi, belanja APBN, insentif pajak, dan penerbitan SBN memengaruhi permintaan agregat dan imbal hasil obligasi.",
      classification: "Mixed",
      causalStatus: "Hypothesis",
    },
    {
      category: "External drivers",
      summary:
        "Kurs USD/IDR, selisih imbal hasil global (UST vs SBN), serta pertumbuhan ekonomi Tiongkok dan AS menjadi jalur transmisi eksternal utama.",
      classification: "Temporary",
      causalStatus: "Empirical relationship",
    },
    {
      category: "Structural drivers",
      summary:
        "Struktur ketergantungan bahan baku impor, produktivitas tenaga kerja, dan efisiensi logistik domestik menentukan sensitivitas jangka panjang.",
      classification: "Structural",
      causalStatus: "Established economic mechanism",
    },
    {
      category: "Seasonal & base-effect factors",
      summary:
        "Pola musiman (HBKN, kuartal akhir tahun anggaran, penyesuaian upah tahunan) serta efek basis tahun lalu menjelaskan deviasi jangka pendek.",
      classification: "Temporary",
      causalStatus: "Empirical relationship",
    },
  ];
}

function buildPrescriptiveBy9Roles(
  moduleId: Phase3ModuleId,
  l1: DescriptiveAnalysis,
  comp?: {
    name: string;
    importCostSharePct: number;
    fxHedgeRatioPct: number;
    energyShareOfCogsPct: number;
    laborShareOfOpexPct: number;
  }
): PrescriptiveRecommendation[] {
  const compName = comp?.name ?? "Perusahaan";
  const valStr = `${l1.latestValue ?? "—"} ${l1.unit}`;
  const isHighMat = l1.materialityLevel === "Material Tinggi";
  const prioHigh: "Kritis" | "Tinggi" = isHighMat ? "Kritis" : "Tinggi";

  return [
    {
      role: "CFO",
      problemFound: `Eksposur ${moduleId} (${l1.indicatorCode} di ${valStr}) berpotensi menggeser target margin EBITDA dan arus kas ${compName}.`,
      potentialImpact: "Varians margin EBITDA dan rasio cakupan bunga (interest coverage) jika tidak dilakukan realokasi anggaran.",
      recommendedAction: "Jalankan re-proyeksi rolling forecast 12 bulan berbasis lapisan simulasi tanpa mengubah budget yang sudah disetujui.",
      rationale: "Menjaga kesiapan likuiditas dan kovenan kredit terhadap skenario downside.",
      priority: prioHigh,
      timeHorizon: "0–3 Bulan",
      monitoringKpi: "EBITDA Margin (%), Net Debt / EBITDA, Interest Coverage Ratio",
      actionTrigger: `Perubahan ${l1.indicatorCode} melewati ambang +/-5% atau +/-50 bps dari asumsi RKAP.`,
      inactionRisk: "Erosi margin tidak terdeteksi hingga penutupan buku kuartalan.",
    },
    {
      role: "Finance Manager",
      problemFound: `Divergensi antara asumsi RKAP awal dan realisasi ${l1.indicatorCode} (${valStr}).`,
      potentialImpact: "Distorsi analisis varians biaya (COGS/OPEX) dan keterlambatan eskalasi pengendalian biaya.",
      recommendedAction: "Aktifkan pemantauan varians COA bulanan yang dipetakan langsung ke driver makro terkait.",
      rationale: "Memisahkan komponen volume operasional dari komponen kenaikan harga akibat faktor makro.",
      priority: "Tinggi",
      timeHorizon: "Bulanan",
      monitoringKpi: "COGS Variance (%), OPEX-to-Revenue Ratio (%)",
      actionTrigger: "Varians harga pembelian > 2.5% di atas standar biaya bulanan.",
      inactionRisk: "Kesalahan penetapan target efisiensi divisi operasional.",
    },
    {
      role: "Treasury",
      problemFound: `Volatilitas suku bunga & nilai tukar terkait ${l1.indicatorCode} (hedging saat ini ${comp?.fxHedgeRatioPct ?? 35}%).`,
      potentialImpact: "Kenaikan beban bunga pinjaman mengambang dan kerugian selisih kurs pada kewajiban valas.",
      recommendedAction: "Evaluasi rasio hedging FX (DNDF/Forward) menuju batas kebijakan 50–65% dan kaji refinancing utang floating.",
      rationale: "Mengunci kepastian arus kas keluar untuk kewajiban impor dan pembayaran bunga.",
      priority: prioHigh,
      timeHorizon: "1–4 Minggu",
      monitoringKpi: "FX Hedge Coverage Ratio (%), Weighted Average Cost of Debt (%)",
      actionTrigger: "USD/IDR menembus +3% dari kurs anggaran atau spread SBN-UST menyempit.",
      inactionRisk: "Lonjakan biaya pembiayaan dan tekanan kas operasional.",
    },
    {
      role: "Procurement",
      problemFound: `Tekanan biaya bahan baku/impor (${comp?.importCostSharePct ?? 35}% porsi impor) saat ${l1.indicatorCode} bergerak.`,
      potentialImpact: "Kenaikan harga pembelian unit material yang langsung memperbesar COGS.",
      recommendedAction: "Negosiasikan kontrak pasokan jangka menengah dengan klausul price-cap atau penyesuaian bertahap berbasis indeks.",
      rationale: "Meredam volatilitas harga spot di tingkat pemasok.",
      priority: "Tinggi",
      timeHorizon: "1–3 Bulan",
      monitoringKpi: "Purchase Price Variance (PPV), Local Sourcing Ratio (%)",
      actionTrigger: "PPI Produsen atau indeks komoditas utama naik > 3% dalam 2 bulan berturut-turut.",
      inactionRisk: "Kenaikan COGS penuh yang tidak dapat dibebankan langsung ke pelanggan.",
    },
    {
      role: "Operations",
      problemFound: `Sensitivitas biaya energi (${comp?.energyShareOfCogsPct ?? 15}% COGS) & tenaga kerja (${comp?.laborShareOfOpexPct ?? 42}% OPEX).`,
      potentialImpact: "Penurunan efisiensi konversi pabrik dan kenaikan biaya per unit produksi.",
      recommendedAction: "Terapkan program efisiensi energi spesifik per batch dan optimalisasi jam lembur berbasis jadwal produksi.",
      rationale: "Mengompensasi tekanan biaya eksternal melalui produktivitas internal.",
      priority: "Menengah",
      timeHorizon: "3–6 Bulan",
      monitoringKpi: "Energy Cost per Unit Output, Output per Labor Hour",
      actionTrigger: "Unit Labor Cost atau intensitas biaya energi meningkat > 2% YoY.",
      inactionRisk: "Kompresi margin operasi di lini manufaktur inti.",
    },
    {
      role: "Supply Chain",
      problemFound: `Risiko gangguan lead time, tarif logistik, dan kenaikan nilai persediaan impor akibat dinamika ${l1.indicatorCode}.`,
      potentialImpact: "Pembengkakan modal kerja (working capital) pada persediaan dan biaya pengangkutan.",
      recommendedAction: "Sesuaikan safety stock secara selektif pada SKU kritis berdenominasi valas dan konsolidasikan rute pengiriman.",
      rationale: "Menyeimbangkan ketahanan pasokan dengan efisiensi perputaran kas (Cash Conversion Cycle).",
      priority: "Menengah",
      timeHorizon: "1–3 Bulan",
      monitoringKpi: "Days Inventory Outstanding (DIO), Logistics Cost % of Revenue",
      actionTrigger: "Tarif logistik atau harga minyak Brent meningkat > 10% dari baseline.",
      inactionRisk: "Stok berlebih berbiaya tinggi atau keterlambatan pemenuhan pesanan.",
    },
    {
      role: "Sales and Marketing",
      problemFound: `Perubahan daya beli dan elastisitas permintaan terkait indikator ${l1.indicatorCode} (${valStr}).`,
      potentialImpact: "Risiko penurunan volume penjualan apabila kenaikan harga jual melampaui daya serap segmen pelanggan.",
      recommendedAction: "Terapkan penyesuaian harga selektif (tiered pricing / value-pack) pada segmen produk dengan elastisitas rendah.",
      rationale: "Menjaga margin tanpa mengorbankan pangsa pasar pada segmen sensitif harga.",
      priority: "Tinggi",
      timeHorizon: "1–2 Bulan",
      monitoringKpi: "Price Realization (%), Volume Retention Rate (%)",
      actionTrigger: "Indeks inflasi internal melampaui 3.5% atau PMI Manufaktur turun di bawah 50.",
      inactionRisk: "Kehilangan volume ke kompetitor atau kegagalan pass-through biaya.",
    },
    {
      role: "Business Owner",
      problemFound: `Keterkaitan antara pergeseran kondisi makro (${l1.indicatorCode}) dan ketahanan imbal hasil ekuitas jangka panjang.`,
      potentialImpact: "Perubahan profil risiko-imbal hasil bisnis inti dan nilai perusahaan.",
      recommendedAction: "Tinjau prioritas alokasi modal untuk ekspansi lini berdaya tahan tinggi serta kurangi ketergantungan input tunggal.",
      rationale: "Memastikan ketahanan portofolio usaha di berbagai siklus ekonomi.",
      priority: "Menengah",
      timeHorizon: "6–12 Bulan",
      monitoringKpi: "ROIC (%), Free Cash Flow Conversion (%)",
      actionTrigger: "Pergeseran rezim makro ke arah Stagflation Pressure atau perlambatan dua kuartal.",
      inactionRisk: "Ekspansi berbiaya modal tinggi saat permintaan melambat.",
    },
    {
      role: "Strategic Management",
      problemFound: `Kesenjangan antara posisi eksposur makro struktural saat ini dan target daya saing industri 3 tahun.`,
      potentialImpact: "Kerentanan kompetitif relatif terhadap pesaing dengan struktur biaya lokal lebih besar.",
      recommendedAction: "Susun peta jalan substitusi bahan baku lokal dan diversifikasi pasar ekspor berbasis analitik lintas modul.",
      rationale: "Membangun lindung nilai alamiah (natural hedge) jangka panjang.",
      priority: "Menengah",
      timeHorizon: "12–24 Bulan",
      monitoringKpi: "Natural FX Hedge Coverage (%), Share of Diversified Revenue (%)",
      actionTrigger: "Evaluasi strategis tengah tahun dan penyusunan rencana jangka panjang (RJPP).",
      inactionRisk: "Ketergantungan permanen pada fluktuasi biaya eksternal.",
    },
  ];
}

function buildStrategic11Dimensions(
  moduleId: Phase3ModuleId,
  l1: DescriptiveAnalysis,
  comp?: {
    name: string;
    industry: string;
    importCostSharePct: number;
    usdRevenueSharePct: number;
  }
): StrategicDimensionItem[] {
  const evidenceBasis = `Observasi ${l1.indicatorCode} = ${l1.latestValue ?? "—"} ${l1.unit} (${l1.latestDate ?? "—"}), rata-rata historis ${l1.historicalAverage ?? "—"}.`;
  const assumption = "Asumsi struktur biaya & eksposur perusahaan tetap konsisten dalam horizon 12–36 bulan.";

  return [
    {
      dimension: "Business Model Implications",
      assessment: `Sensitivitas model bisnis ${comp?.name ?? "perusahaan"} terhadap ${moduleId} menuntut fleksibilitas antara kontrak berbasis biaya (cost-plus) dan produk bernilai tambah tinggi.`,
      evidenceBasis,
      assumptionUsed: assumption,
    },
    {
      dimension: "Competitive Positioning",
      assessment: "Perusahaan dengan efisiensi energi dan rasio kandungan lokal lebih tinggi mampu menjaga margin dan merebut pangsa pasar saat biaya input meningkat.",
      evidenceBasis,
      assumptionUsed: assumption,
    },
    {
      dimension: "Pricing Strategy",
      assessment: "Gunakan mekanisme indeksasi harga transparan pada kontrak B2B dan segmentasi paket produk pada kanal ritel untuk menjaga pass-through margin.",
      evidenceBasis,
      assumptionUsed: assumption,
    },
    {
      dimension: "Cost Structure Resilience",
      assessment: `Porsi impor ${comp?.importCostSharePct ?? 35}% menuntut peninjauan struktur biaya tetap vs variabel agar titik impas tetap aman di skenario stres.`,
      evidenceBasis,
      assumptionUsed: assumption,
    },
    {
      dimension: "Capital Allocation",
      assessment: "Prioritaskan proyek CAPEX dengan payback period pendek (< 3 tahun) dan efisiensi energi/otomatisasi di atas ekspansi kapasitas spekulatif.",
      evidenceBasis,
      assumptionUsed: assumption,
    },
    {
      dimension: "Funding Strategy",
      assessment: "Seimbangkan tenor utang tetap (fixed-rate) dan fasilitas kredit berbasis Rupiah untuk mengurangi volatilitas beban bunga dan selisih kurs.",
      evidenceBasis,
      assumptionUsed: assumption,
    },
    {
      dimension: "Market Expansion",
      assessment: "Arahkan ekspansi ke sektor hilir/wilayah dengan pertumbuhan konsumsi di atas rata-rata nasional dan sensitivitas bunga rendah.",
      evidenceBasis,
      assumptionUsed: assumption,
    },
    {
      dimension: "Supply Chain Diversification",
      assessment: "Kurangi konsentrasi pemasok lintas mata uang tunggal dengan membangun kualifikasi pemasok domestik dan alternatif ASEAN.",
      evidenceBasis,
      assumptionUsed: assumption,
    },
    {
      dimension: "Currency Diversification",
      assessment: `Tingkatkan pendapatan ekspor (${comp?.usdRevenueSharePct ?? 15}% USD) atau kontrak terkait USD secara selektif untuk membentuk natural hedge atas biaya impor.`,
      evidenceBasis,
      assumptionUsed: assumption,
    },
    {
      dimension: "Investment Timing",
      assessment: "Gunakan sinyal leading indicators (PMI Manufaktur & kurva SBN) untuk mengeksekusi pengadaan aset besar saat biaya pendanaan melandai.",
      evidenceBasis,
      assumptionUsed: assumption,
    },
    {
      dimension: "Strategic Risk",
      assessment: "Risiko strategis utama adalah kombinasi perlambatan permintaan (demand shock) dan kenaikan biaya input secara bersamaan (margin compression ganda).",
      evidenceBasis,
      assumptionUsed: assumption,
    },
  ];
}
