import { eq } from "drizzle-orm";
import { db } from "../db/index.ts";
import {
  coaAccounts,
  companies,
  companyEconomicExposures,
  economicAlerts,
  economicCountries,
  economicCurrencies,
  economicDataQualityResults,
  economicIndicators,
  economicMeasurementUnits,
  economicObservations,
  economicScenarios,
  economicSources,
  forecastModels,
  glSnapshots,
  organizations,
  riskRegister,
} from "../db/schema.ts";
import { STANDARD_UNITS } from "../engines/masterDataEngine.ts";
import { runDataQualityEvaluation } from "./dataQualityService.ts";

let seedPromise: Promise<void> | null = null;

interface IndicatorSeed {
  code: string;
  name: string;
  nameEn: string;
  category: string;
  subCategory: string;
  countryCode: string;
  region: string;
  unit: string;
  frequency: string;
  sourceCode: string;
  externalSeriesId?: string;
  isLeading: boolean;
  description: string;
  series: number[];
}

function buildMonthlyDates(count: number, endYear = 2026, endMonth = 11): string[] {
  const dates: string[] = [];
  const base = new Date(Date.UTC(endYear, endMonth - 1, 1));
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() - i, 1));
    dates.push(d.toISOString().slice(0, 10));
  }
  return dates;
}

const INDICATOR_SEEDS: IndicatorSeed[] = [
  {
    code: "IDN_CPI_YOY",
    name: "Inflasi IHK Indonesia (YoY)",
    nameEn: "Indonesia Headline CPI Inflation (YoY)",
    category: "inflation",
    subCategory: "headline",
    countryCode: "IDN",
    region: "ASEAN",
    unit: "% YoY",
    frequency: "monthly",
    sourceCode: "BPS_IDN",
    externalSeriesId: "FP.CPI.TOTL.ZG",
    isLeading: false,
    description: "Indeks Harga Konsumen tahunan resmi BPS Indonesia.",
    series: [2.61, 2.57, 2.75, 3.05, 3.00, 2.84, 2.51, 2.13, 2.12, 1.84, 1.71, 1.55, 1.57, 1.68, 1.95, 2.18, 2.34, 2.48, 2.62, 2.55, 2.68, 2.74, 2.81, 2.76],
  },
  {
    code: "IDN_CORE_CPI_YOY",
    name: "Inflasi Inti Indonesia (YoY)",
    nameEn: "Indonesia Core CPI (YoY)",
    category: "inflation",
    subCategory: "core",
    countryCode: "IDN",
    region: "ASEAN",
    unit: "% YoY",
    frequency: "monthly",
    sourceCode: "BPS_IDN",
    isLeading: true,
    description: "Inflasi inti di luar komponen energi dan pangan bergejolak.",
    series: [1.80, 1.68, 1.77, 1.82, 1.93, 1.90, 1.95, 2.02, 2.09, 2.21, 2.26, 2.26, 2.36, 2.48, 2.45, 2.51, 2.49, 2.54, 2.58, 2.61, 2.59, 2.64, 2.67, 2.65],
  },
  {
    code: "IDN_FOOD_CPI_YOY",
    name: "Inflasi Bahan Pangan (YoY)",
    nameEn: "Indonesia Volatile Food Inflation (YoY)",
    category: "inflation",
    subCategory: "food",
    countryCode: "IDN",
    region: "ASEAN",
    unit: "% YoY",
    frequency: "monthly",
    sourceCode: "BPS_IDN",
    isLeading: false,
    description: "Komponen inflasi pangan bergejolak yang memengaruhi daya beli rumah tangga.",
    series: [5.84, 6.12, 6.85, 7.04, 6.18, 4.95, 3.63, 3.04, 2.57, 2.24, 2.10, 2.42, 2.85, 3.12, 3.45, 3.68, 3.42, 3.18, 3.25, 3.40, 3.55, 3.48, 3.62, 3.51],
  },
  {
    code: "IDN_PPI_YOY",
    name: "Indeks Harga Produsen (PPI YoY)",
    nameEn: "Indonesia Producer Price Index (YoY)",
    category: "inflation",
    subCategory: "ppi",
    countryCode: "IDN",
    region: "ASEAN",
    unit: "% YoY",
    frequency: "monthly",
    sourceCode: "BPS_IDN",
    isLeading: true,
    description: "Tekanan biaya di tingkat produsen/pabrikan sebelum transmisi ke konsumen.",
    series: [2.40, 2.55, 2.70, 2.95, 3.10, 3.05, 2.88, 2.76, 2.65, 2.52, 2.48, 2.60, 2.78, 2.92, 3.15, 3.28, 3.35, 3.22, 3.18, 3.24, 3.31, 3.38, 3.44, 3.40],
  },
  {
    code: "IDN_BI_RATE",
    name: "Suku Bunga Acuan BI Rate",
    nameEn: "Bank Indonesia Policy Rate (BI Rate)",
    category: "interest_rate",
    subCategory: "policy_rate",
    countryCode: "IDN",
    region: "ASEAN",
    unit: "%",
    frequency: "monthly",
    sourceCode: "BANK_INDONESIA",
    isLeading: true,
    description: "BI-7Day Reverse Repo Rate / BI Rate sebagai acuan kebijakan moneter Indonesia.",
    series: [6.00, 6.00, 6.00, 6.25, 6.25, 6.25, 6.25, 6.25, 6.00, 6.00, 6.00, 6.00, 5.75, 5.75, 5.75, 5.50, 5.50, 5.50, 5.25, 5.25, 5.25, 5.25, 5.25, 5.00],
  },
  {
    code: "IDN_SBN_10Y",
    name: "Yield Obligasi Pemerintah SBN 10Y",
    nameEn: "Indonesia 10Y Government Bond Yield",
    category: "interest_rate",
    subCategory: "bond_yield",
    countryCode: "IDN",
    region: "ASEAN",
    unit: "%",
    frequency: "monthly",
    sourceCode: "KEMENKEU_IDN",
    isLeading: true,
    description: "Imbal hasil SUN/SBN benchmark tenor 10 tahun.",
    series: [6.58, 6.61, 6.69, 7.05, 6.92, 7.07, 6.90, 6.63, 6.45, 6.79, 6.87, 7.00, 6.98, 6.85, 6.94, 6.88, 6.76, 6.69, 6.62, 6.58, 6.54, 6.49, 6.52, 6.46],
  },
  {
    code: "IDN_SBN_2Y",
    name: "Yield Obligasi Pemerintah SBN 2Y",
    nameEn: "Indonesia 2Y Government Bond Yield",
    category: "interest_rate",
    subCategory: "bond_yield",
    countryCode: "IDN",
    region: "ASEAN",
    unit: "%",
    frequency: "monthly",
    sourceCode: "KEMENKEU_IDN",
    isLeading: true,
    description: "Imbal hasil SUN/SBN benchmark tenor 2 tahun.",
    series: [6.32, 6.35, 6.42, 6.81, 6.74, 6.78, 6.59, 6.41, 6.24, 6.48, 6.55, 6.68, 6.52, 6.40, 6.44, 6.32, 6.25, 6.18, 6.08, 6.02, 5.96, 5.92, 5.95, 5.88],
  },
  {
    code: "USA_FED_RATE",
    name: "Federal Funds Target Rate (Upper)",
    nameEn: "US Federal Funds Effective Rate",
    category: "interest_rate",
    subCategory: "policy_rate",
    countryCode: "USA",
    region: "NORTH_AMERICA",
    unit: "%",
    frequency: "monthly",
    sourceCode: "FRED_US",
    externalSeriesId: "FEDFUNDS",
    isLeading: true,
    description: "Suku bunga acuan Federal Reserve Amerika Serikat.",
    series: [5.50, 5.50, 5.50, 5.50, 5.50, 5.50, 5.50, 5.50, 5.00, 5.00, 4.75, 4.50, 4.50, 4.50, 4.25, 4.25, 4.00, 4.00, 3.75, 3.75, 3.75, 3.50, 3.50, 3.50],
  },
  {
    code: "USA_UST_10Y",
    name: "US Treasury 10Y Yield",
    nameEn: "US 10-Year Treasury Constant Maturity Yield",
    category: "interest_rate",
    subCategory: "bond_yield",
    countryCode: "USA",
    region: "NORTH_AMERICA",
    unit: "%",
    frequency: "monthly",
    sourceCode: "FRED_US",
    externalSeriesId: "DGS10",
    isLeading: true,
    description: "Benchmark imbal hasil obligasi pemerintah AS 10 tahun.",
    series: [4.06, 4.21, 4.21, 4.54, 4.48, 4.31, 4.25, 3.87, 3.72, 4.10, 4.36, 4.39, 4.58, 4.42, 4.31, 4.24, 4.18, 4.12, 4.04, 3.98, 3.95, 3.92, 3.96, 3.90],
  },
  {
    code: "FX_USD_IDR",
    name: "Kurs Spot USD/IDR (JISDOR)",
    nameEn: "USD/IDR Spot Exchange Rate",
    category: "fx",
    subCategory: "spot",
    countryCode: "IDN",
    region: "ASEAN",
    unit: "IDR/USD",
    frequency: "monthly",
    sourceCode: "BANK_INDONESIA",
    externalSeriesId: "USD-IDR",
    isLeading: true,
    description: "Nilai tukar Rupiah terhadap Dolar AS (rata-rata/akhir periode).",
    series: [15630, 15695, 15853, 16249, 16250, 16421, 16260, 15455, 15138, 15705, 15856, 16162, 16280, 16340, 16190, 16050, 15920, 15860, 15790, 15840, 15910, 15875, 15945, 15890],
  },
  {
    code: "FX_EUR_IDR",
    name: "Kurs EUR/IDR",
    nameEn: "EUR/IDR Exchange Rate",
    category: "fx",
    subCategory: "cross",
    countryCode: "IDN",
    region: "EUROPE",
    unit: "IDR/EUR",
    frequency: "monthly",
    sourceCode: "FRANKFURTER_ECB",
    externalSeriesId: "EUR-IDR",
    isLeading: false,
    description: "Kurs silang Euro terhadap Rupiah.",
    series: [16950, 16980, 17110, 17420, 17610, 17580, 17600, 17080, 16890, 17040, 16750, 16820, 16910, 17050, 17120, 17090, 17020, 16980, 16940, 17010, 17080, 17040, 17110, 17060],
  },
  {
    code: "FX_CNY_IDR",
    name: "Kurs CNY/IDR",
    nameEn: "CNY/IDR Exchange Rate",
    category: "fx",
    subCategory: "cross",
    countryCode: "IDN",
    region: "EAST_ASIA",
    unit: "IDR/CNY",
    frequency: "monthly",
    sourceCode: "FRANKFURTER_ECB",
    externalSeriesId: "CNY-IDR",
    isLeading: false,
    description: "Kurs Yuan Tiongkok terhadap Rupiah untuk eksposur impor bahan baku.",
    series: [2175, 2180, 2195, 2242, 2245, 2260, 2240, 2168, 2155, 2205, 2190, 2214, 2230, 2242, 2225, 2212, 2204, 2198, 2192, 2201, 2210, 2205, 2215, 2208],
  },
  {
    code: "FX_SGD_IDR",
    name: "Kurs SGD/IDR",
    nameEn: "SGD/IDR Exchange Rate",
    category: "fx",
    subCategory: "cross",
    countryCode: "IDN",
    region: "ASEAN",
    unit: "IDR/SGD",
    frequency: "monthly",
    sourceCode: "FRANKFURTER_ECB",
    externalSeriesId: "SGD-IDR",
    isLeading: false,
    description: "Kurs Dolar Singapura terhadap Rupiah.",
    series: [11660, 11685, 11760, 11940, 12010, 12110, 12130, 11850, 11780, 11890, 11820, 11895, 11960, 12010, 11940, 11890, 11860, 11840, 11820, 11855, 11890, 11870, 11910, 11885],
  },
  {
    code: "CMDTY_BRENT",
    name: "Minyak Mentah Brent",
    nameEn: "Brent Crude Oil Spot Price",
    category: "commodity",
    subCategory: "energy",
    countryCode: "GLB",
    region: "GLOBAL",
    unit: "USD/bbl",
    frequency: "monthly",
    sourceCode: "MARKET_COMMODITY",
    isLeading: true,
    description: "Harga minyak mentah acuan global Brent (dampak langsung logistik & subsidi energi).",
    series: [80.2, 83.6, 85.4, 89.0, 82.0, 82.6, 85.2, 80.3, 74.0, 75.6, 74.3, 73.8, 78.4, 76.1, 74.8, 73.5, 72.9, 74.2, 75.6, 76.4, 74.9, 73.8, 74.5, 73.9],
  },
  {
    code: "CMDTY_COAL",
    name: "Batu Bara Acuan Newcastle",
    nameEn: "Newcastle Thermal Coal Futures",
    category: "commodity",
    subCategory: "energy",
    countryCode: "GLB",
    region: "APAC",
    unit: "USD/MT",
    frequency: "monthly",
    sourceCode: "MARKET_COMMODITY",
    isLeading: true,
    description: "Harga acuan batu bara termal Newcastle.",
    series: [128.5, 124.2, 131.0, 134.8, 141.2, 136.5, 138.0, 145.6, 142.1, 144.8, 141.5, 132.4, 126.0, 119.5, 116.8, 118.2, 121.0, 123.5, 122.4, 120.8, 119.4, 121.6, 123.1, 122.0],
  },
  {
    code: "CMDTY_CPO",
    name: "Crude Palm Oil (CPO)",
    nameEn: "Crude Palm Oil Benchmark (MDEX)",
    category: "commodity",
    subCategory: "agriculture",
    countryCode: "GLB",
    region: "ASEAN",
    unit: "USD/MT",
    frequency: "monthly",
    sourceCode: "MARKET_COMMODITY",
    isLeading: true,
    description: "Harga CPO acuan regional yang memengaruhi ekspor & biaya bahan baku pangan.",
    series: [835, 845, 912, 920, 865, 855, 870, 882, 935, 1020, 1085, 1040, 995, 980, 965, 940, 925, 938, 952, 968, 975, 962, 978, 970],
  },
  {
    code: "CMDTY_GOLD",
    name: "Emas Spot Global (XAU)",
    nameEn: "Gold Spot Price (XAU/USD)",
    category: "commodity",
    subCategory: "precious_metals",
    countryCode: "GLB",
    region: "GLOBAL",
    unit: "USD/oz",
    frequency: "monthly",
    sourceCode: "MARKET_COMMODITY",
    isLeading: false,
    description: "Harga emas global sebagai indikator safe-haven & ekspektasi inflasi.",
    series: [2039, 2044, 2230, 2286, 2327, 2326, 2447, 2503, 2634, 2744, 2643, 2624, 2710, 2860, 2915, 2980, 2945, 2990, 3025, 3040, 3015, 3060, 3085, 3070],
  },
  {
    code: "CMDTY_COPPER",
    name: "Tembaga Industri (Copper)",
    nameEn: "LME Copper Benchmark",
    category: "commodity",
    subCategory: "industrial_metals",
    countryCode: "GLB",
    region: "GLOBAL",
    unit: "USD/MT",
    frequency: "monthly",
    sourceCode: "MARKET_COMMODITY",
    isLeading: true,
    description: "Harga tembaga industri (indikator ekspansi manufaktur & infrastruktur global).",
    series: [8450, 8390, 8860, 9890, 10040, 9590, 9220, 9235, 9830, 9505, 9010, 8768, 9040, 9320, 9580, 9410, 9490, 9620, 9710, 9650, 9590, 9680, 9740, 9715],
  },
  {
    code: "IDN_GDP_YOY",
    name: "Pertumbuhan PDB Riil Indonesia (YoY)",
    nameEn: "Indonesia Real GDP Growth (YoY)",
    category: "gdp",
    subCategory: "real_gdp",
    countryCode: "IDN",
    region: "ASEAN",
    unit: "% YoY",
    frequency: "quarterly",
    sourceCode: "BPS_IDN",
    externalSeriesId: "NY.GDP.MKTP.KD.ZG",
    isLeading: false,
    description: "Pertumbuhan Produk Domestik Bruto riil atas dasar harga konstan (BPS).",
    series: [5.04, 5.11, 5.05, 4.95, 5.02, 5.08, 5.12, 5.15, 5.10, 5.14, 5.18, 5.21],
  },
  {
    code: "IDN_CONSUMPTION_YOY",
    name: "Pertumbuhan Konsumsi Rumah Tangga",
    nameEn: "Indonesia Household Consumption Growth (YoY)",
    category: "gdp",
    subCategory: "consumption",
    countryCode: "IDN",
    region: "ASEAN",
    unit: "% YoY",
    frequency: "quarterly",
    sourceCode: "BPS_IDN",
    isLeading: false,
    description: "Kontributor utama (~54%) PDB Indonesia.",
    series: [4.91, 4.93, 4.91, 4.98, 4.95, 5.01, 5.04, 5.08, 5.02, 5.06, 5.11, 5.14],
  },
  {
    code: "IDN_INVESTMENT_YOY",
    name: "Pertumbuhan PMTB / Investasi (YoY)",
    nameEn: "Indonesia Gross Fixed Capital Formation (YoY)",
    category: "gdp",
    subCategory: "investment",
    countryCode: "IDN",
    region: "ASEAN",
    unit: "% YoY",
    frequency: "quarterly",
    sourceCode: "BPS_IDN",
    isLeading: true,
    description: "Pembentukan Modal Tetap Bruto (CAPEX swasta & infrastruktur).",
    series: [3.79, 4.43, 5.15, 4.62, 4.78, 4.95, 5.12, 5.20, 5.08, 5.25, 5.38, 5.45],
  },
  {
    code: "IDN_PMI_MFG",
    name: "PMI Manufaktur Indonesia",
    nameEn: "Indonesia Manufacturing PMI",
    category: "industry",
    subCategory: "manufacturing",
    countryCode: "IDN",
    region: "ASEAN",
    unit: "Index (50=Neutral)",
    frequency: "monthly",
    sourceCode: "BANK_INDONESIA",
    isLeading: true,
    description: "Purchasing Managers Index sektor manufaktur (>50 ekspansi).",
    series: [52.9, 52.7, 54.2, 52.9, 52.1, 50.7, 49.3, 48.9, 49.2, 49.2, 49.6, 51.2, 51.9, 52.4, 51.8, 51.5, 52.1, 52.6, 52.3, 52.8, 53.1, 52.9, 53.2, 53.4],
  },
  {
    code: "IDN_UNEMPLOYMENT",
    name: "Tingkat Pengangguran Terbuka (TPT)",
    nameEn: "Indonesia Open Unemployment Rate",
    category: "labor",
    subCategory: "unemployment",
    countryCode: "IDN",
    region: "ASEAN",
    unit: "%",
    frequency: "quarterly",
    sourceCode: "BPS_IDN",
    externalSeriesId: "SL.UEM.TOTL.ZS",
    isLeading: false,
    description: "Persentase angkatan kerja menganggur terhadap total angkatan kerja.",
    series: [5.32, 4.82, 4.91, 4.85, 4.80, 4.76, 4.74, 4.70, 4.68, 4.65, 4.62, 4.60],
  },
  {
    code: "IDN_WAGE_GROWTH",
    name: "Pertumbuhan Upah Nominal Industri (YoY)",
    nameEn: "Indonesia Industrial Wage & Minimum Wage Growth",
    category: "labor",
    subCategory: "wage",
    countryCode: "IDN",
    region: "ASEAN",
    unit: "% YoY",
    frequency: "quarterly",
    sourceCode: "BPS_IDN",
    isLeading: true,
    description: "Pertumbuhan rata-rata upah minimum provinsi & upah sektor industri.",
    series: [4.10, 4.25, 4.40, 4.55, 5.20, 5.45, 5.60, 5.80, 6.20, 6.10, 5.95, 5.85],
  },
  {
    code: "GLB_GDP_YOY",
    name: "Pertumbuhan PDB Global (IMF/WB)",
    nameEn: "Global Real GDP Growth (YoY)",
    category: "global",
    subCategory: "growth",
    countryCode: "GLB",
    region: "GLOBAL",
    unit: "% YoY",
    frequency: "quarterly",
    sourceCode: "IMF_WEO",
    isLeading: false,
    description: "Pertumbuhan output ekonomi dunia berbobot PPP.",
    series: [3.20, 3.20, 3.15, 3.10, 3.18, 3.22, 3.25, 3.24, 3.20, 3.26, 3.30, 3.32],
  },
  {
    code: "USA_GDP_YOY",
    name: "Pertumbuhan PDB Riil AS (YoY)",
    nameEn: "United States Real GDP Growth (YoY)",
    category: "global",
    subCategory: "country",
    countryCode: "USA",
    region: "NORTH_AMERICA",
    unit: "% YoY",
    frequency: "quarterly",
    sourceCode: "FRED_US",
    externalSeriesId: "A191RL1Q225SBEA",
    isLeading: false,
    description: "Pertumbuhan ekonomi tahunan Amerika Serikat.",
    series: [2.90, 3.00, 2.70, 2.50, 2.40, 2.35, 2.28, 2.25, 2.15, 2.20, 2.30, 2.35],
  },
  {
    code: "CHN_GDP_YOY",
    name: "Pertumbuhan PDB Riil Tiongkok (YoY)",
    nameEn: "China Real GDP Growth (YoY)",
    category: "global",
    subCategory: "country",
    countryCode: "CHN",
    region: "EAST_ASIA",
    unit: "% YoY",
    frequency: "quarterly",
    sourceCode: "WORLD_BANK",
    externalSeriesId: "NY.GDP.MKTP.KD.ZG",
    isLeading: false,
    description: "Pertumbuhan ekonomi Tiongkok (mitra dagang & permintaan komoditas utama Indonesia).",
    series: [5.30, 4.70, 4.60, 5.40, 5.00, 4.85, 4.75, 4.70, 4.65, 4.60, 4.55, 4.62],
  },
];

export async function ensureSeedData(): Promise<void> {
  if (seedPromise) return seedPromise;
  seedPromise = runSeed().catch((err) => {
    seedPromise = null;
    throw err;
  });
  return seedPromise;
}

async function runSeed(): Promise<void> {
  const existingOrgs = await db.select().from(organizations).limit(1);
  let orgId = existingOrgs[0]?.id;

  if (!orgId) {
    const [org] = await db
      .insert(organizations)
      .values({
        code: "NUSANTARA_GRP",
        name: "Nusantara Enterprise Group",
        tier: "institutional",
        baseCurrency: "IDR",
      })
      .returning();
    orgId = org.id;

    // Seed 3 Indonesian operating companies with full Finance OS snapshots
    const companySeeds = [
      {
        code: "PT_NMI",
        name: "PT Nusantara Manufaktur Industri",
        industry: "Manufaktur & Petrokimia",
        annualRevenueIdr: "4850000000000.00",
        ebitdaMarginPct: "19.2000",
        totalDebtIdr: "1650000000000.00",
        gl: {
          revenueIdr: "4850000000000.00",
          cogsIdr: "3298000000000.00",
          opexIdr: "620800000000.00",
          payrollIdr: "260736000000.00",
          logisticsIdr: "148992000000.00",
          interestExpenseIdr: "138600000000.00",
          netIncomeIdr: "618228000000.00",
          operatingCashFlowIdr: "712500000000.00",
          workingCapitalIdr: "680000000000.00",
          capexIdr: "310000000000.00",
        },
        exposure: {
          importCostSharePct: "44.0000",
          usdRevenueSharePct: "18.0000",
          usdDebtIdrEq: "540000000000.00",
          floatingRateDebtIdr: "980000000000.00",
          energyShareOfCogsPct: "19.5000",
          logisticsShareOfOpexPct: "24.0000",
          laborShareOfOpexPct: "42.0000",
          demandGdpElasticity: "1.3500",
          priceInflationPassThroughPct: "52.0000",
          fxHedgeRatioPct: "38.0000",
        },
      },
      {
        code: "PT_SDR",
        name: "PT Sentosa Distribusi & Ritel",
        industry: "FMCG & Ritel Konsumer",
        annualRevenueIdr: "3120000000000.00",
        ebitdaMarginPct: "14.8000",
        totalDebtIdr: "740000000000.00",
        gl: {
          revenueIdr: "3120000000000.00",
          cogsIdr: "2184000000000.00",
          opexIdr: "474240000000.00",
          payrollIdr: "227635200000.00",
          logisticsIdr: "118560000000.00",
          interestExpenseIdr: "62900000000.00",
          netIncomeIdr: "311110800000.00",
          operatingCashFlowIdr: "368000000000.00",
          workingCapitalIdr: "420000000000.00",
          capexIdr: "145000000000.00",
        },
        exposure: {
          importCostSharePct: "22.0000",
          usdRevenueSharePct: "4.0000",
          usdDebtIdrEq: "120000000000.00",
          floatingRateDebtIdr: "460000000000.00",
          energyShareOfCogsPct: "8.5000",
          logisticsShareOfOpexPct: "25.0000",
          laborShareOfOpexPct: "48.0000",
          demandGdpElasticity: "1.4500",
          priceInflationPassThroughPct: "64.0000",
          fxHedgeRatioPct: "25.0000",
        },
      },
      {
        code: "PT_CEL",
        name: "PT Cakrawala Energi & Logistik",
        industry: "Energi, Pertambangan & Logistik",
        annualRevenueIdr: "6240000000000.00",
        ebitdaMarginPct: "26.4000",
        totalDebtIdr: "2280000000000.00",
        gl: {
          revenueIdr: "6240000000000.00",
          cogsIdr: "3931200000000.00",
          opexIdr: "661440000000.00",
          payrollIdr: "211660800000.00",
          logisticsIdr: "238118400000.00",
          interestExpenseIdr: "198360000000.00",
          netIncomeIdr: "1130220000000.00",
          operatingCashFlowIdr: "1280000000000.00",
          workingCapitalIdr: "890000000000.00",
          capexIdr: "540000000000.00",
        },
        exposure: {
          importCostSharePct: "28.0000",
          usdRevenueSharePct: "58.0000",
          usdDebtIdrEq: "1150000000000.00",
          floatingRateDebtIdr: "1450000000000.00",
          energyShareOfCogsPct: "28.0000",
          logisticsShareOfOpexPct: "36.0000",
          laborShareOfOpexPct: "32.0000",
          demandGdpElasticity: "0.9500",
          priceInflationPassThroughPct: "70.0000",
          fxHedgeRatioPct: "55.0000",
        },
      },
    ];

    for (const c of companySeeds) {
      const [comp] = await db
        .insert(companies)
        .values({
          organizationId: orgId,
          code: c.code,
          name: c.name,
          industry: c.industry,
          countryCode: "IDN",
          baseCurrency: "IDR",
          annualRevenueIdr: c.annualRevenueIdr,
          ebitdaMarginPct: c.ebitdaMarginPct,
          totalDebtIdr: c.totalDebtIdr,
        })
        .returning();

      await db.insert(glSnapshots).values([
        {
          companyId: comp.id,
          period: "2026-FY",
          recordLayer: "actual",
          ...c.gl,
        },
        {
          companyId: comp.id,
          period: "2027-FY",
          recordLayer: "approved_forecast",
          ...c.gl,
        },
      ]);

      await db.insert(companyEconomicExposures).values({
        companyId: comp.id,
        ...c.exposure,
      });

      await db.insert(coaAccounts).values([
        { companyId: comp.id, accountCode: "4100", accountName: "Pendapatan Penjualan Domestik & Ekspor", statementType: "PL", category: "revenue", macroDriverCode: "IDN_GDP_YOY" },
        { companyId: comp.id, accountCode: "5100", accountName: "Beban Pokok Bahan Baku Impor", statementType: "PL", category: "cogs", macroDriverCode: "FX_USD_IDR" },
        { companyId: comp.id, accountCode: "5200", accountName: "Beban Energi & Utilitas Pabrik", statementType: "PL", category: "cogs", macroDriverCode: "CMDTY_BRENT" },
        { companyId: comp.id, accountCode: "6100", accountName: "Beban Gaji & Tunjangan Karyawan", statementType: "PL", category: "opex", macroDriverCode: "IDN_WAGE_GROWTH" },
        { companyId: comp.id, accountCode: "6200", accountName: "Beban Distribusi & Logistik", statementType: "PL", category: "opex", macroDriverCode: "CMDTY_BRENT" },
        { companyId: comp.id, accountCode: "7100", accountName: "Beban Bunga Pinjaman Bank & Obligasi", statementType: "PL", category: "interest", macroDriverCode: "IDN_BI_RATE" },
      ]);

      await db.insert(riskRegister).values([
        {
          companyId: comp.id,
          riskCode: `${c.code}-FX-01`,
          title: "Eksposur Pelemahan USD/IDR terhadap COGS Impor",
          category: "fx",
          likelihoodScore: 4,
          impactScore: 4,
          estimatedEbitdaAtRiskIdr: "95000000000.00",
          mitigationPlan: "Tingkatkan hedging forward/DNDF hingga minimal 60% eksposur impor kuartal berjalan.",
          ownerRole: "Treasury",
          status: "mitigating",
        },
        {
          companyId: comp.id,
          riskCode: `${c.code}-IR-02`,
          title: "Risiko Suku Bunga Mengambang pada Fasilitas Kredit",
          category: "interest_rate",
          likelihoodScore: 3,
          impactScore: 4,
          estimatedEbitdaAtRiskIdr: "42000000000.00",
          mitigationPlan: "Konversi 30% utang floating ke suku bunga tetap atau Interest Rate Swap.",
          ownerRole: "CFO",
          status: "open",
        },
      ]);
    }
  }

  // Seed Data Sources if empty
  const existingSources = await db.select().from(economicSources).limit(1);
  if (existingSources.length === 0) {
    await db.insert(economicSources).values([
      { code: "BANK_INDONESIA", name: "Bank Indonesia (BI & JISDOR)", providerType: "official_api", jurisdiction: "IDN", baseUrl: "https://www.bi.go.id", licenseType: "Public Official Statistics", refreshSchedule: "daily", status: "active" },
      { code: "BPS_IDN", name: "Badan Pusat Statistik (BPS)", providerType: "official_api", jurisdiction: "IDN", baseUrl: "https://webapi.bps.go.id", licenseType: "Public Open Data (API Key / CSV)", refreshSchedule: "monthly", status: "active" },
      { code: "KEMENKEU_IDN", name: "Kementerian Keuangan RI (DJPPR)", providerType: "official_api", jurisdiction: "IDN", baseUrl: "https://www.kemenkeu.go.id", licenseType: "Public Sovereign Bond Data", refreshSchedule: "daily", status: "active" },
      { code: "OJK_IDN", name: "Otoritas Jasa Keuangan (OJK)", providerType: "official_api", jurisdiction: "IDN", baseUrl: "https://www.ojk.go.id", licenseType: "Public Regulatory Statistics", refreshSchedule: "monthly", status: "active" },
      { code: "WORLD_BANK", name: "World Bank Open Data API v2", providerType: "official_api", jurisdiction: "GLOBAL", baseUrl: "https://api.worldbank.org/v2", licenseType: "CC BY 4.0 Open API", refreshSchedule: "quarterly", status: "active" },
      { code: "IMF_WEO", name: "IMF World Economic Outlook", providerType: "official_api", jurisdiction: "GLOBAL", baseUrl: "https://www.imf.org/external/datamapper/api/v1", licenseType: "IMF Public Data", refreshSchedule: "quarterly", status: "active" },
      { code: "FRED_US", name: "Federal Reserve Economic Data (FRED)", providerType: "official_api", jurisdiction: "USA", baseUrl: "https://api.stlouisfed.org/fred", licenseType: "FRED API Key", refreshSchedule: "daily", status: "active" },
      { code: "FRANKFURTER_ECB", name: "ECB / Frankfurter FX Reference", providerType: "official_api", jurisdiction: "GLOBAL", baseUrl: "https://api.frankfurter.dev/v1", licenseType: "Open FX Reference API", refreshSchedule: "daily", status: "active" },
      { code: "MARKET_COMMODITY", name: "Global Commodity Benchmark Registry", providerType: "market_feed", jurisdiction: "GLOBAL", baseUrl: null, licenseType: "Licensed / Manual CSV", refreshSchedule: "daily", status: "active" },
    ]);
  }

  // Seed Forecast Models Registry
  const existingModels = await db.select().from(forecastModels).limit(1);
  if (existingModels.length === 0) {
    await db.insert(forecastModels).values([
      { code: "ARIMA", name: "Autoregressive Integrated Moving Average", family: "ARIMA", version: "1.0.0-ts", description: "Univariate AR(p) dengan differencing otomatis berbasis uji stasioneritas.", hyperparameters: { maxP: 2, autoDiff: true }, status: "approved" },
      { code: "SARIMA", name: "Seasonal ARIMA", family: "SARIMA", version: "1.0.0-ts", description: "ARIMA dengan penyesuaian musiman 12-bulan / 4-kuartal.", hyperparameters: { seasonalLag: 12 }, status: "approved" },
      { code: "VAR", name: "Vector Autoregression (Ridge)", family: "VAR", version: "1.0.0-ts", description: "Model dinamika multivariat dengan mean-reversion stabilization.", hyperparameters: { lagOrder: 1 }, status: "approved" },
      { code: "GARCH", name: "GARCH(1,1) / EWMA Conditional Volatility", family: "GARCH", version: "1.0.0-ts", description: "Memodelkan volatilitas bersyarat untuk interval prediksi dinamis.", hyperparameters: { lambda: 0.94 }, status: "approved" },
      { code: "StateSpace", name: "Damped Local Linear Trend (State-Space)", family: "StateSpace", version: "1.0.0-ts", description: "State-space damped trend filtering untuk seri makro non-stasioner.", hyperparameters: { alpha: 0.42, beta: 0.18, phi: 0.86 }, status: "approved" },
      { code: "ML_Ridge", name: "Ridge Autoregressive ML", family: "ML", version: "1.0.0-ts", description: "Regresi L2-regularized pada fitur lag & momentum.", hyperparameters: { lags: 3, l2: 0.12 }, status: "approved" },
      { code: "Ensemble", name: "Institutional 4-Model Ensemble", family: "Ensemble", version: "1.0.0-ts", description: "Kombinasi terkalibrasi ARIMA + SARIMA + StateSpace + Ridge ML.", hyperparameters: { weights: [0.25, 0.25, 0.3, 0.2] }, status: "approved" },
    ]);
  }

  // Seed Economic Indicators & Observations
  const existingInds = await db.select().from(economicIndicators).limit(1);
  if (existingInds.length === 0) {
    const monthlyDates24 = buildMonthlyDates(24, 2026, 11);
    const quarterlyDates12 = [
      "2024-03-01", "2024-06-01", "2024-09-01", "2024-12-01",
      "2025-03-01", "2025-06-01", "2025-09-01", "2025-12-01",
      "2026-03-01", "2026-06-01", "2026-09-01", "2026-12-01",
    ];

    for (const item of INDICATOR_SEEDS) {
      const [ind] = await db
        .insert(economicIndicators)
        .values({
          code: item.code,
          name: item.name,
          nameEn: item.nameEn,
          category: item.category,
          subCategory: item.subCategory,
          countryCode: item.countryCode,
          region: item.region,
          unit: item.unit,
          frequency: item.frequency,
          sourceCode: item.sourceCode,
          externalSeriesId: item.externalSeriesId ?? null,
          isLeading: item.isLeading,
          description: item.description,
        })
        .returning();

      const dates = item.frequency === "quarterly" ? quarterlyDates12 : monthlyDates24;
      const obsValues = item.series.map((val, idx) => {
        const prev = idx > 0 ? item.series[idx - 1] : val;
        const consensus = Math.round(((val + prev) / 2) * 1000) / 1000;
        return {
          indicatorId: ind.id,
          observationDate: dates[idx],
          value: val.toFixed(6),
          consensusValue: consensus.toFixed(6),
          previousValue: prev.toFixed(6),
          isRevised: false,
          qualityStatus: "verified",
          sourceAttribution: `${item.sourceCode} Official Reference`,
        };
      });

      await db.insert(economicObservations).values(obsValues);
    }

    // Seed initial executive alerts & scenarios
    const allComps = await db.select().from(companies);
    const primaryComp = allComps[0];
    if (primaryComp && orgId) {
      await db.insert(economicAlerts).values([
        {
          organizationId: orgId,
          companyId: primaryComp.id,
          indicatorCode: "FX_USD_IDR",
          alertType: "fx_threshold",
          severity: "warning",
          title: "USD/IDR Mendekati Batas Sensitivitas Hedging",
          message: "Kurs USD/IDR berada di Rp 15.890; rasio lindung nilai saat ini 38% di bawah target kebijakan 55%.",
          thresholdValue: "15800.000000",
          observedValue: "15890.000000",
        },
        {
          organizationId: orgId,
          companyId: primaryComp.id,
          indicatorCode: "IDN_BI_RATE",
          alertType: "interest_rate_change",
          severity: "info",
          title: "Pelacakan Transmisi Penurunan BI Rate ke Suku Bunga Kredit",
          message: "BI Rate di level 5.00% membuka ruang refinansiasi utang floating-rate perusahaan sebesar Rp 980M.",
          thresholdValue: "5.250000",
          observedValue: "5.000000",
        },
        {
          organizationId: orgId,
          companyId: primaryComp.id,
          indicatorCode: "IDN_PPI_YOY",
          alertType: "inflation_threshold",
          severity: "high",
          title: "Divergensi PPI Produsen (3.40%) vs CPI Konsumen (2.76%)",
          message: "Tekanan biaya produsen melebihi inflasi konsumen (+64 bps), berisiko menekan gross margin apabila pass-through tertahan.",
          thresholdValue: "3.000000",
          observedValue: "3.400000",
        },
      ]);

      await db.insert(economicScenarios).values([
        {
          organizationId: orgId,
          companyId: primaryComp.id,
          name: "Base Case 2027 (Konsensus BI & Kemenkeu)",
          scenarioType: "base",
          horizonMonths: 12,
          shocksJson: {
            gdpGrowthDeltaPp: 0,
            inflationDeltaPp: 0,
            fxDepreciationPct: 0.8,
            interestRateDeltaBps: 0,
            commodityEnergyDeltaPct: 2.0,
            wageGrowthDeltaPp: 0.3,
          },
          monteCarloTrials: 1000,
          status: "approved",
          createdByUid: "system",
        },
        {
          organizationId: orgId,
          companyId: primaryComp.id,
          name: "Stress Test: Stagflasi & Pelemahan Rupiah +14%",
          scenarioType: "severe_downside",
          horizonMonths: 12,
          shocksJson: {
            gdpGrowthDeltaPp: -2.4,
            inflationDeltaPp: 3.2,
            fxDepreciationPct: 14.0,
            interestRateDeltaBps: 225,
            commodityEnergyDeltaPct: 35.0,
            wageGrowthDeltaPp: 2.8,
          },
          monteCarloTrials: 1000,
          status: "active",
          createdByUid: "system",
        },
      ]);
    }
  }

  // Seed Phase 1 Master Data: Countries, Currencies & Measurement Units
  const existingCountries = await db.select().from(economicCountries).limit(1);
  if (existingCountries.length === 0) {
    await db.insert(economicCountries).values([
      { countryCode: "IDN", iso2Code: "ID", name: "Indonesia", region: "ASEAN", currencyCode: "IDR", classification: "Emerging Market", timezone: "Asia/Jakarta" },
      { countryCode: "USA", iso2Code: "US", name: "United States", region: "NORTH_AMERICA", currencyCode: "USD", classification: "Developed Market", timezone: "America/New_York" },
      { countryCode: "CHN", iso2Code: "CN", name: "China", region: "EAST_ASIA", currencyCode: "CNY", classification: "Emerging Market", timezone: "Asia/Shanghai" },
      { countryCode: "SGP", iso2Code: "SG", name: "Singapore", region: "ASEAN", currencyCode: "SGD", classification: "Developed Market", timezone: "Asia/Singapore" },
      { countryCode: "MYS", iso2Code: "MY", name: "Malaysia", region: "ASEAN", currencyCode: "MYR", classification: "Emerging Market", timezone: "Asia/Kuala_Lumpur" },
      { countryCode: "JPN", iso2Code: "JP", name: "Japan", region: "EAST_ASIA", currencyCode: "JPY", classification: "Developed Market", timezone: "Asia/Tokyo" },
      { countryCode: "EUR", iso2Code: "EU", name: "Euro Area", region: "EUROPE", currencyCode: "EUR", classification: "Developed Market", timezone: "Europe/Frankfurt" },
      { countryCode: "GLB", iso2Code: "XX", name: "Global Benchmark", region: "GLOBAL", currencyCode: "USD", classification: "Global Composite", timezone: "UTC" },
    ]);
  }

  const existingCurrencies = await db.select().from(economicCurrencies).limit(1);
  if (existingCurrencies.length === 0) {
    await db.insert(economicCurrencies).values([
      { currencyCode: "IDR", name: "Indonesian Rupiah", symbol: "Rp", decimalPrecision: 0, fxBaseCurrency: "IDR", fxQuoteConvention: "BASE_IDR" },
      { currencyCode: "USD", name: "US Dollar", symbol: "$", decimalPrecision: 2, fxBaseCurrency: "USD", fxQuoteConvention: "IDR_PER_USD" },
      { currencyCode: "EUR", name: "Euro", symbol: "€", decimalPrecision: 2, fxBaseCurrency: "EUR", fxQuoteConvention: "IDR_PER_EUR" },
      { currencyCode: "CNY", name: "Chinese Yuan Renminbi", symbol: "¥", decimalPrecision: 2, fxBaseCurrency: "CNY", fxQuoteConvention: "IDR_PER_CNY" },
      { currencyCode: "SGD", name: "Singapore Dollar", symbol: "S$", decimalPrecision: 2, fxBaseCurrency: "SGD", fxQuoteConvention: "IDR_PER_SGD" },
      { currencyCode: "JPY", name: "Japanese Yen", symbol: "¥", decimalPrecision: 0, fxBaseCurrency: "JPY", fxQuoteConvention: "IDR_PER_JPY" },
      { currencyCode: "MYR", name: "Malaysian Ringgit", symbol: "RM", decimalPrecision: 2, fxBaseCurrency: "MYR", fxQuoteConvention: "IDR_PER_MYR" },
    ]);
  }

  const existingUnits = await db.select().from(economicMeasurementUnits).limit(1);
  if (existingUnits.length === 0) {
    await db.insert(economicMeasurementUnits).values(
      STANDARD_UNITS.map((u) => ({
        unitCode: u.unitCode,
        unitName: u.unitName,
        dimension: u.dimension,
        baseUnitCode: u.baseUnitCode,
        conversionFactorToBase: u.factorToBase.toFixed(8),
        description: `${u.unitName} (${u.dimension})`,
      }))
    );
  }

  // Run initial Phase 2 Data Quality Evaluation if empty
  const existingDq = await db.select().from(economicDataQualityResults).limit(1);
  if (existingDq.length === 0) {
    await runDataQualityEvaluation();
  }

  // Idempotently ensure expanded HUB 01-15 canonical indicators exist on both fresh and existing DBs
  await ensureExpandedMacroIndicators();
}

const EXPANDED_INDICATOR_SEEDS: IndicatorSeed[] = [
  // HUB 05 — Financial Conditions & Credit
  {
    code: "IDN_CREDIT_GROWTH",
    name: "Pertumbuhan Kredit Perbankan (YoY)",
    nameEn: "Indonesia Bank Credit Growth (YoY)",
    category: "credit",
    subCategory: "credit_growth",
    countryCode: "IDN",
    region: "ASEAN",
    unit: "% YoY",
    frequency: "monthly",
    sourceCode: "OJK_IDN",
    isLeading: true,
    description: "Pertumbuhan penyaluran kredit perbankan nasional (referensi SPI OJK).",
    series: [11.2, 11.4, 11.8, 12.1, 12.0, 12.3, 12.4, 11.4, 10.8, 10.9, 10.6, 10.4, 10.3, 10.1, 9.8, 9.6, 9.9, 10.1, 10.4, 10.6, 10.8, 10.9, 11.0, 11.1],
  },
  {
    code: "IDN_PRIVATE_CREDIT_GDP",
    name: "Kredit Sektor Swasta (% PDB)",
    nameEn: "Indonesia Domestic Credit to Private Sector (% GDP)",
    category: "credit",
    subCategory: "leverage",
    countryCode: "IDN",
    region: "ASEAN",
    unit: "% PDB",
    frequency: "quarterly",
    sourceCode: "WORLD_BANK",
    externalSeriesId: "FS.AST.PRVT.GD.ZS",
    isLeading: false,
    description: "Rasio kredit domestik ke sektor swasta terhadap PDB (World Bank WDI).",
    series: [38.2, 38.5, 38.7, 39.0, 39.1, 39.3, 39.5, 39.8, 40.0, 40.2, 40.5, 40.6],
  },
  {
    code: "IDN_BANK_NPL",
    name: "Rasio Kredit Bermasalah NPL Gross",
    nameEn: "Indonesia Banking Gross NPL Ratio",
    category: "credit",
    subCategory: "asset_quality",
    countryCode: "IDN",
    region: "ASEAN",
    unit: "%",
    frequency: "monthly",
    sourceCode: "OJK_IDN",
    isLeading: false,
    description: "Rasio Non-Performing Loan (NPL) gross perbankan nasional.",
    series: [2.35, 2.32, 2.28, 2.30, 2.34, 2.26, 2.24, 2.22, 2.21, 2.20, 2.18, 2.16, 2.19, 2.22, 2.25, 2.23, 2.20, 2.18, 2.17, 2.16, 2.15, 2.14, 2.13, 2.12],
  },
  // HUB 06 — Fiscal Policy & Sovereign Debt
  {
    code: "IDN_FISCAL_BALANCE_GDP",
    name: "Defisit / Surplus Fiskal APBN (% PDB)",
    nameEn: "Indonesia Fiscal Balance (% GDP)",
    category: "fiscal",
    subCategory: "budget_balance",
    countryCode: "IDN",
    region: "ASEAN",
    unit: "% PDB",
    frequency: "quarterly",
    sourceCode: "KEMENKEU_IDN",
    isLeading: false,
    description: "Rasio keseimbangan fiskal APBN terhadap PDB (referensi Kemenkeu RI).",
    series: [-1.7, -1.9, -2.1, -2.3, -2.0, -2.1, -2.2, -2.4, -2.2, -2.1, -2.2, -2.3],
  },
  {
    code: "IDN_GOVT_DEBT_GDP",
    name: "Rasio Utang Pemerintah (% PDB)",
    nameEn: "Indonesia Central Government Debt (% GDP)",
    category: "fiscal",
    subCategory: "sovereign_debt",
    countryCode: "IDN",
    region: "ASEAN",
    unit: "% PDB",
    frequency: "quarterly",
    sourceCode: "WORLD_BANK",
    externalSeriesId: "GC.DOD.TOTL.GD.ZS",
    isLeading: false,
    description: "Rasio utang pemerintah pusat terhadap PDB (World Bank WDI / DJPPR).",
    series: [38.9, 39.1, 39.3, 39.5, 39.4, 39.2, 39.1, 39.0, 39.1, 39.3, 39.2, 39.2],
  },
  {
    code: "IDN_PRIMARY_BALANCE_GDP",
    name: "Keseimbangan Primer APBN (% PDB)",
    nameEn: "Indonesia Primary Fiscal Balance (% GDP)",
    category: "fiscal",
    subCategory: "primary_balance",
    countryCode: "IDN",
    region: "ASEAN",
    unit: "% PDB",
    frequency: "quarterly",
    sourceCode: "KEMENKEU_IDN",
    isLeading: false,
    description: "Saldo anggaran di luar pembayaran bunga utang (% PDB).",
    series: [0.35, 0.2, 0.05, -0.1, -0.05, -0.12, -0.15, -0.22, -0.18, -0.14, -0.16, -0.15],
  },
  // HUB 07 — Trade & Supply Chain
  {
    code: "IDN_TRADE_BALANCE_USD",
    name: "Neraca Perdagangan Barang RI",
    nameEn: "Indonesia Merchandise Trade Balance",
    category: "trade",
    subCategory: "trade_balance",
    countryCode: "IDN",
    region: "ASEAN",
    unit: "USD Bn",
    frequency: "monthly",
    sourceCode: "BPS_IDN",
    isLeading: true,
    description: "Selisih ekspor dan impor barang bulanan Indonesia.",
    series: [2.0, 0.87, 4.47, 3.56, 2.93, 2.39, 0.5, 2.9, 3.26, 2.48, 4.42, 2.24, 3.49, 3.12, 4.33, 2.85, 3.1, 2.75, 2.95, 3.22, 3.4, 3.05, 2.88, 3.15],
  },
  {
    code: "IDN_CURRENT_ACCOUNT_GDP",
    name: "Transaksi Berjalan / Current Account (% PDB)",
    nameEn: "Indonesia Current Account Balance (% GDP)",
    category: "trade",
    subCategory: "current_account",
    countryCode: "IDN",
    region: "ASEAN",
    unit: "% PDB",
    frequency: "quarterly",
    sourceCode: "WORLD_BANK",
    externalSeriesId: "BN.CAB.XOKA.GD.ZS",
    isLeading: false,
    description: "Saldo transaksi berjalan terhadap PDB (World Bank WDI / BI).",
    series: [-0.7, -0.9, -0.6, -0.4, -0.5, -0.7, -0.6, -0.5, -0.4, -0.3, -0.5, -0.4],
  },
  {
    code: "IDN_TRADE_OPENNESS_GDP",
    name: "Keterbukaan Perdagangan (% PDB)",
    nameEn: "Indonesia Trade Openness (% GDP)",
    category: "trade",
    subCategory: "openness",
    countryCode: "IDN",
    region: "ASEAN",
    unit: "% PDB",
    frequency: "quarterly",
    sourceCode: "WORLD_BANK",
    externalSeriesId: "NE.TRD.GNFS.ZS",
    isLeading: false,
    description: "Jumlah ekspor dan impor barang & jasa terhadap PDB (World Bank WDI).",
    series: [41.2, 41.6, 42.1, 42.4, 42.0, 41.8, 42.3, 42.6, 42.9, 43.1, 42.8, 43.0],
  },
  {
    code: "IDN_FDI_GDP",
    name: "Arus Masuk FDI Netto (% PDB)",
    nameEn: "Indonesia Foreign Direct Investment Net Inflows (% GDP)",
    category: "trade",
    subCategory: "capital_flow",
    countryCode: "IDN",
    region: "ASEAN",
    unit: "% PDB",
    frequency: "quarterly",
    sourceCode: "WORLD_BANK",
    externalSeriesId: "BX.KLT.DINV.WD.GD.ZS",
    isLeading: true,
    description: "Investasi asing langsung netto terhadap PDB (World Bank WDI).",
    series: [1.55, 1.62, 1.58, 1.68, 1.72, 1.65, 1.74, 1.78, 1.81, 1.76, 1.82, 1.85],
  },
  // HUB 08 — FX Reserves & Global Liquidity
  {
    code: "IDN_FX_RESERVES_USD",
    name: "Cadangan Devisa Indonesia",
    nameEn: "Indonesia Foreign Exchange Reserves",
    category: "liquidity",
    subCategory: "reserves",
    countryCode: "IDN",
    region: "ASEAN",
    unit: "USD Bn",
    frequency: "monthly",
    sourceCode: "WORLD_BANK",
    externalSeriesId: "FI.RES.TOTL.CD",
    isLeading: true,
    description: "Total cadangan devisa termasuk emas moneter dalam miliar USD.",
    series: [145.1, 144.0, 140.4, 136.2, 139.0, 140.2, 145.4, 150.2, 149.9, 151.2, 150.2, 155.7, 156.1, 154.5, 157.1, 156.8, 158.2, 157.6, 158.9, 159.4, 160.1, 159.8, 160.6, 161.2],
  },
  {
    code: "IDN_RESERVE_IMPORT_MONTHS",
    name: "Kecukupan Cadangan Devisa (Bulan Impor)",
    nameEn: "Indonesia Reserve Adequacy (Months of Imports)",
    category: "liquidity",
    subCategory: "adequacy",
    countryCode: "IDN",
    region: "ASEAN",
    unit: "Bulan",
    frequency: "monthly",
    sourceCode: "BANK_INDONESIA",
    isLeading: false,
    description: "Rasio kecukupan cadangan devisa untuk membiayai impor dan pembayaran utang luar negeri pemerintah.",
    series: [6.4, 6.3, 6.2, 6.0, 6.1, 6.2, 6.3, 6.5, 6.4, 6.4, 6.3, 6.5, 6.6, 6.5, 6.6, 6.5, 6.6, 6.6, 6.7, 6.7, 6.8, 6.7, 6.8, 6.8],
  },
  // HUB 10 — Economic Sentiment & Expectations
  {
    code: "IDN_CONSUMER_CONFIDENCE",
    name: "Indeks Keyakinan Konsumen (IKK BI)",
    nameEn: "Indonesia Consumer Confidence Index",
    category: "sentiment",
    subCategory: "consumer",
    countryCode: "IDN",
    region: "ASEAN",
    unit: "Indeks",
    frequency: "monthly",
    sourceCode: "BANK_INDONESIA",
    isLeading: true,
    description: "Survei konsumen Bank Indonesia; skor >100 menandakan optimisme.",
    series: [125.0, 123.1, 123.8, 127.7, 125.2, 123.3, 123.4, 124.4, 123.5, 121.1, 125.9, 127.7, 127.2, 126.4, 124.8, 123.9, 124.5, 125.1, 125.8, 126.2, 126.0, 126.6, 127.0, 126.8],
  },
  {
    code: "IDN_INFLATION_EXP_12M",
    name: "Ekspektasi Inflasi 12 Bulan (Proxy Survei)",
    nameEn: "Indonesia 12-Month Inflation Expectations (Proxy)",
    category: "sentiment",
    subCategory: "expectations",
    countryCode: "IDN",
    region: "ASEAN",
    unit: "%",
    frequency: "monthly",
    sourceCode: "BANK_INDONESIA",
    isLeading: true,
    description: "Proxy ekspektasi inflasi 12 bulan ke depan berdasarkan tren inti & pangan.",
    series: [2.8, 2.75, 2.9, 3.05, 3.0, 2.85, 2.7, 2.55, 2.5, 2.4, 2.45, 2.5, 2.55, 2.6, 2.65, 2.7, 2.68, 2.65, 2.7, 2.72, 2.74, 2.75, 2.78, 2.76],
  },
  // HUB 11 — Geopolitical & Economic Risk
  {
    code: "GLB_EPU_INDEX",
    name: "Indeks Ketidakpastian Kebijakan Global (EPU)",
    nameEn: "Global Economic Policy Uncertainty Index (Proxy)",
    category: "risk",
    subCategory: "policy_uncertainty",
    countryCode: "GLB",
    region: "GLOBAL",
    unit: "Indeks",
    frequency: "monthly",
    sourceCode: "IMF_WEO",
    isLeading: true,
    description: "Proxy indeks ketidakpastian kebijakan ekonomi global (normal ~100).",
    series: [195, 202, 188, 210, 198, 205, 214, 222, 218, 230, 245, 238, 228, 215, 210, 204, 198, 192, 189, 195, 202, 198, 194, 191],
  },
  {
    code: "IDN_CDS_5Y_PROXY",
    name: "Risiko Sovereign CDS 5Y Indonesia (Proxy)",
    nameEn: "Indonesia 5Y Sovereign CDS Spread (Proxy)",
    category: "risk",
    subCategory: "sovereign_risk",
    countryCode: "IDN",
    region: "ASEAN",
    unit: "bps",
    frequency: "monthly",
    sourceCode: "KEMENKEU_IDN",
    isLeading: true,
    description: "Proxy premi risiko gagal bayar obligasi negara tenor 5 tahun.",
    series: [72, 74, 75, 81, 78, 79, 76, 71, 69, 73, 75, 76, 77, 74, 75, 73, 71, 70, 69, 68, 69, 67, 68, 67],
  },
  {
    code: "IDN_SOVEREIGN_SPREAD_UST",
    name: "Spread Imbal Hasil SBN 10Y vs UST 10Y",
    nameEn: "Indonesia 10Y SBN minus US 10Y Treasury Spread",
    category: "risk",
    subCategory: "yield_spread",
    countryCode: "IDN",
    region: "ASEAN",
    unit: "%",
    frequency: "monthly",
    sourceCode: "KEMENKEU_IDN",
    isLeading: true,
    description: "Selisih imbal hasil obligasi 10Y Indonesia terhadap US Treasury 10Y.",
    series: [2.52, 2.40, 2.48, 2.51, 2.44, 2.76, 2.65, 2.76, 2.73, 2.69, 2.51, 2.61, 2.40, 2.43, 2.63, 2.64, 2.58, 2.57, 2.58, 2.60, 2.59, 2.57, 2.56, 2.56],
  },
  // HUB 14 — Cross-Asset Macro
  {
    code: "IDN_IDX_COMPOSITE",
    name: "Indeks Harga Saham Gabungan (IHSG Proxy)",
    nameEn: "Indonesia IDX Composite Equity Index (Reference)",
    category: "cross_asset",
    subCategory: "equity",
    countryCode: "IDN",
    region: "ASEAN",
    unit: "Indeks",
    frequency: "monthly",
    sourceCode: "IDX_IDN",
    isLeading: true,
    description: "Indeks ekuitas acuan Bursa Efek Indonesia untuk sensitivitas lintas aset (referensi/proxy).",
    series: [7208, 7316, 7289, 7234, 6971, 7064, 7256, 7671, 7528, 7574, 7114, 7080, 7109, 6885, 7010, 7125, 7210, 7280, 7345, 7410, 7390, 7460, 7515, 7540],
  },
  {
    code: "USA_SP500_INDEX",
    name: "S&P 500 Equity Benchmark (Proxy)",
    nameEn: "US S&P 500 Equity Index (Reference)",
    category: "cross_asset",
    subCategory: "equity",
    countryCode: "USA",
    region: "NORTH_AMERICA",
    unit: "Indeks",
    frequency: "monthly",
    sourceCode: "FRED_US",
    isLeading: true,
    description: "Indeks saham AS untuk pemetaan risiko global dan korelasi lintas aset.",
    series: [4845, 5096, 5254, 5035, 5277, 5460, 5522, 5648, 5762, 5705, 6032, 5980, 6040, 5950, 5880, 5990, 6075, 6120, 6180, 6210, 6250, 6290, 6320, 6340],
  },
  // HUB 01 & HUB 02 — Peer Countries Comparison (World Bank live-sync capable)
  {
    code: "SGP_GDP_YOY",
    name: "Pertumbuhan PDB Riil Singapura (YoY)",
    nameEn: "Singapore Real GDP Growth (YoY)",
    category: "global",
    subCategory: "country",
    countryCode: "SGP",
    region: "ASEAN",
    unit: "% YoY",
    frequency: "quarterly",
    sourceCode: "WORLD_BANK",
    externalSeriesId: "NY.GDP.MKTP.KD.ZG",
    isLeading: true,
    description: "Pertumbuhan ekonomi Singapura (pusat dagang & keuangan ASEAN).",
    series: [2.7, 2.9, 4.1, 4.3, 3.8, 3.4, 3.1, 2.9, 3.0, 3.2, 3.1, 3.3],
  },
  {
    code: "MYS_GDP_YOY",
    name: "Pertumbuhan PDB Riil Malaysia (YoY)",
    nameEn: "Malaysia Real GDP Growth (YoY)",
    category: "global",
    subCategory: "country",
    countryCode: "MYS",
    region: "ASEAN",
    unit: "% YoY",
    frequency: "quarterly",
    sourceCode: "WORLD_BANK",
    externalSeriesId: "NY.GDP.MKTP.KD.ZG",
    isLeading: false,
    description: "Pertumbuhan ekonomi Malaysia (pembanding utama ASEAN).",
    series: [4.2, 5.9, 5.3, 5.0, 4.8, 4.6, 4.5, 4.4, 4.6, 4.7, 4.5, 4.6],
  },
  {
    code: "JPN_GDP_YOY",
    name: "Pertumbuhan PDB Riil Jepang (YoY)",
    nameEn: "Japan Real GDP Growth (YoY)",
    category: "global",
    subCategory: "country",
    countryCode: "JPN",
    region: "EAST_ASIA",
    unit: "% YoY",
    frequency: "quarterly",
    sourceCode: "WORLD_BANK",
    externalSeriesId: "NY.GDP.MKTP.KD.ZG",
    isLeading: false,
    description: "Pertumbuhan ekonomi Jepang (mitra dagang & investor utama Asia).",
    series: [0.2, 0.8, 0.5, 1.1, 0.9, 1.0, 0.8, 0.7, 0.8, 0.9, 0.85, 0.92],
  },
  {
    code: "USA_CPI_YOY",
    name: "Inflasi IHK Amerika Serikat (YoY)",
    nameEn: "US Headline CPI Inflation (YoY)",
    category: "inflation",
    subCategory: "headline",
    countryCode: "USA",
    region: "NORTH_AMERICA",
    unit: "% YoY",
    frequency: "monthly",
    sourceCode: "WORLD_BANK",
    externalSeriesId: "FP.CPI.TOTL.ZG",
    isLeading: true,
    description: "Inflasi konsumen AS yang mengarahkan kebijakan The Fed & USD global.",
    series: [3.1, 3.2, 3.5, 3.4, 3.3, 3.0, 2.9, 2.5, 2.4, 2.6, 2.7, 2.9, 2.8, 2.7, 2.6, 2.5, 2.5, 2.4, 2.5, 2.6, 2.6, 2.7, 2.68, 2.65],
  },
  {
    code: "CHN_CPI_YOY",
    name: "Inflasi IHK Tiongkok (YoY)",
    nameEn: "China Headline CPI Inflation (YoY)",
    category: "inflation",
    subCategory: "headline",
    countryCode: "CHN",
    region: "EAST_ASIA",
    unit: "% YoY",
    frequency: "monthly",
    sourceCode: "WORLD_BANK",
    externalSeriesId: "FP.CPI.TOTL.ZG",
    isLeading: false,
    description: "Inflasi konsumen Tiongkok sebagai sinyal permintaan domestik Asia.",
    series: [-0.8, 0.7, 0.1, 0.3, 0.3, 0.2, 0.5, 0.6, 0.4, 0.3, 0.2, 0.1, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.85, 0.9, 0.88, 0.95, 1.0, 1.02],
  },
];

async function ensureExpandedMacroIndicators(): Promise<void> {
  // Ensure IDX_IDN source record exists
  const existingIdxSrc = await db
    .select()
    .from(economicSources)
    .where(eq(economicSources.code, "IDX_IDN"))
    .limit(1);
  if (existingIdxSrc.length === 0) {
    await db.insert(economicSources).values({
      code: "IDX_IDN",
      name: "Bursa Efek Indonesia (IDX Reference)",
      providerType: "market_feed",
      jurisdiction: "IDN",
      baseUrl: "https://www.idx.co.id",
      licenseType: "Licensed / Proxy Reference",
      refreshSchedule: "daily",
      status: "active",
      providerStatus: "not_configured",
    });
  }

  const existingAll = await db.select({ code: economicIndicators.code }).from(economicIndicators);
  const existingCodes = new Set(existingAll.map((r) => r.code));
  const monthlyDates24 = buildMonthlyDates(24, 2026, 11);
  const quarterlyDates12 = [
    "2024-03-01", "2024-06-01", "2024-09-01", "2024-12-01",
    "2025-03-01", "2025-06-01", "2025-09-01", "2025-12-01",
    "2026-03-01", "2026-06-01", "2026-09-01", "2026-12-01",
  ];

  const insertedCodes: string[] = [];
  for (const item of EXPANDED_INDICATOR_SEEDS) {
    if (existingCodes.has(item.code)) continue;
    const [ind] = await db
      .insert(economicIndicators)
      .values({
        code: item.code,
        name: item.name,
        nameEn: item.nameEn,
        category: item.category,
        subCategory: item.subCategory,
        countryCode: item.countryCode,
        region: item.region,
        unit: item.unit,
        frequency: item.frequency,
        sourceCode: item.sourceCode,
        externalSeriesId: item.externalSeriesId ?? null,
        isLeading: item.isLeading,
        description: item.description,
      })
      .returning();

    const dates = item.frequency === "quarterly" ? quarterlyDates12 : monthlyDates24;
    const obsValues = item.series.map((val, idx) => {
      const prev = idx > 0 ? item.series[idx - 1] : val;
      const consensus = Math.round(((val + prev) / 2) * 1000) / 1000;
      return {
        indicatorId: ind.id,
        observationDate: dates[idx],
        value: val.toFixed(6),
        consensusValue: consensus.toFixed(6),
        previousValue: prev.toFixed(6),
        isRevised: false,
        qualityStatus: "verified",
        sourceAttribution:
          item.sourceCode === "IDX_IDN" || item.code.includes("PROXY")
            ? `${item.sourceCode} Analytical Proxy Reference`
            : `${item.sourceCode} Official Reference (Cached)`,
      };
    });

    await db.insert(economicObservations).values(obsValues);
    insertedCodes.push(item.code);
  }

  for (const code of insertedCodes) {
    await runDataQualityEvaluation(code);
  }
}

