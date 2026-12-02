export const INDICATOR_CLASSIFICATIONS = [
  { code: "inflation", label: "Inflation", description: "Consumer, core, food, and producer price inflation." },
  { code: "monetary_policy", label: "Monetary Policy", description: "Central bank policy rates, reserve ratios, and liquidity." },
  { code: "interest_rate", label: "Interest Rates", description: "Sovereign bond yields, interbank rates, and credit spreads." },
  { code: "fx", label: "Foreign Exchange", description: "Spot, reference (JISDOR), and cross currency rates." },
  { code: "commodity", label: "Commodities", description: "Metals, agricultural goods, CPO, coal, and nickel benchmarks." },
  { code: "energy", label: "Energy", description: "Crude oil (Brent/WTI), LNG, electricity tariffs, and fuel." },
  { code: "gdp", label: "GDP", description: "Real/nominal GDP growth, expenditure, and output gaps." },
  { code: "labor", label: "Labor", description: "Wages, minimum wage (UMP), unemployment, and productivity." },
  { code: "trade", label: "Trade", description: "Exports, imports, trade balance, and terms of trade." },
  { code: "fiscal", label: "Fiscal", description: "APBN deficit, tax revenue ratio, and sovereign debt-to-GDP." },
  { code: "financial_markets", label: "Financial Markets", description: "Equity indices (IHSG), credit growth, and volatility." },
  { code: "industry", label: "Industry", description: "Manufacturing PMI, capacity utilization, and sector output." },
  { code: "consumption", label: "Consumption", description: "Retail sales index, consumer confidence (IKK), and household demand." },
  { code: "investment", label: "Investment", description: "PMTB / Gross fixed capital formation and FDI/DDI realization." },
  { code: "purchasing_power", label: "Purchasing Power", description: "Real wage growth, disposable income, and CPI pass-through." },
] as const;

export interface UnitSpec {
  unitCode: string;
  unitName: string;
  dimension: "ratio" | "index" | "currency_rate" | "volume_energy" | "mass" | "energy" | "labor" | "count";
  baseUnitCode: string;
  factorToBase: number;
}

export const STANDARD_UNITS: UnitSpec[] = [
  { unitCode: "%", unitName: "Percentage", dimension: "ratio", baseUnitCode: "%", factorToBase: 1 },
  { unitCode: "% YoY", unitName: "Percentage Year-on-Year", dimension: "ratio", baseUnitCode: "%", factorToBase: 1 },
  { unitCode: "% MoM", unitName: "Percentage Month-on-Month", dimension: "ratio", baseUnitCode: "%", factorToBase: 1 },
  { unitCode: "bps", unitName: "Basis Points", dimension: "ratio", baseUnitCode: "%", factorToBase: 0.01 },
  { unitCode: "Index", unitName: "Index Points (Base 100)", dimension: "index", baseUnitCode: "Index", factorToBase: 1 },
  { unitCode: "Pts", unitName: "Diffusion Points (PMI)", dimension: "index", baseUnitCode: "Index", factorToBase: 1 },
  { unitCode: "MT", unitName: "Metric Ton", dimension: "mass", baseUnitCode: "kg", factorToBase: 1000 },
  { unitCode: "kg", unitName: "Kilogram", dimension: "mass", baseUnitCode: "kg", factorToBase: 1 },
  { unitCode: "bbl", unitName: "Barrel (Crude Oil)", dimension: "volume_energy", baseUnitCode: "liter", factorToBase: 158.9873 },
  { unitCode: "liter", unitName: "Liter", dimension: "volume_energy", baseUnitCode: "liter", factorToBase: 1 },
  { unitCode: "kWh", unitName: "Kilowatt-hour", dimension: "energy", baseUnitCode: "kWh", factorToBase: 1 },
  { unitCode: "MWh", unitName: "Megawatt-hour", dimension: "energy", baseUnitCode: "kWh", factorToBase: 1000 },
  { unitCode: "Million Persons", unitName: "Million Persons", dimension: "labor", baseUnitCode: "Persons", factorToBase: 1_000_000 },
  { unitCode: "Persons", unitName: "Persons", dimension: "labor", baseUnitCode: "Persons", factorToBase: 1 },
  { unitCode: "Hours", unitName: "Working Hours", dimension: "count", baseUnitCode: "Hours", factorToBase: 1 },
];

export function convertMeasurementUnit(
  value: number,
  fromUnitCode: string,
  toUnitCode: string
): {
  convertedValue: number;
  fromUnit: string;
  toUnit: string;
  dimension: string;
  formula: string;
} {
  if (!Number.isFinite(value)) {
    throw new Error("Nilai numerik tidak valid untuk konversi unit.");
  }
  const from = STANDARD_UNITS.find((u) => u.unitCode.toLowerCase() === fromUnitCode.trim().toLowerCase());
  const to = STANDARD_UNITS.find((u) => u.unitCode.toLowerCase() === toUnitCode.trim().toLowerCase());

  if (!from || !to) {
    throw new Error(`Unit tidak dikenal: ${!from ? fromUnitCode : toUnitCode}.`);
  }
  if (from.dimension !== to.dimension) {
    throw new Error(
      `Ketidakcocokan dimensi: tidak dapat mengonversi '${from.unitCode}' (${from.dimension}) ke '${to.unitCode}' (${to.dimension}).`
    );
  }

  const baseVal = value * from.factorToBase;
  const convertedValue = baseVal / to.factorToBase;
  return {
    convertedValue: Math.round(convertedValue * 1_000_000) / 1_000_000,
    fromUnit: from.unitCode,
    toUnit: to.unitCode,
    dimension: from.dimension,
    formula: `${value} * ${from.factorToBase} / ${to.factorToBase}`,
  };
}

/**
 * Explicit FX convention conversion preventing IDR/USD vs USD/IDR inversion mistakes.
 * `idrPerCurrency` maps each ISO currency code to how many IDR equal 1 unit of that currency.
 * Example: idrPerCurrency.USD = 15890 means 1 USD = 15,890 IDR (quote convention: IDR_PER_USD).
 */
export function convertFxCurrency(params: {
  amount: number;
  fromCurrency: string;
  toCurrency: string;
  idrPerCurrency: Record<string, number>;
}): {
  convertedAmount: number;
  effectiveRate: number;
  convention: string;
} {
  if (!Number.isFinite(params.amount)) {
    throw new Error("Jumlah mata uang harus berupa angka valid.");
  }
  const from = params.fromCurrency.trim().toUpperCase();
  const to = params.toCurrency.trim().toUpperCase();

  const fromIdrRate = from === "IDR" ? 1 : params.idrPerCurrency[from];
  const toIdrRate = to === "IDR" ? 1 : params.idrPerCurrency[to];

  if (!fromIdrRate || fromIdrRate <= 0) {
    throw new Error(`Kurs referensi IDR/${from} tidak tersedia atau tidak valid.`);
  }
  if (!toIdrRate || toIdrRate <= 0) {
    throw new Error(`Kurs referensi IDR/${to} tidak tersedia atau tidak valid.`);
  }

  const amountInIdr = params.amount * fromIdrRate;
  const convertedAmount = amountInIdr / toIdrRate;
  const effectiveRate = fromIdrRate / toIdrRate;

  return {
    convertedAmount: Math.round(convertedAmount * 10000) / 10000,
    effectiveRate: Math.round(effectiveRate * 1_000_000) / 1_000_000,
    convention: `1 ${from} = ${effectiveRate.toFixed(6)} ${to} (via IDR base pivot)`,
  };
}
