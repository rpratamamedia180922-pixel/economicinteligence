export interface BaselineFinancials {
  period: string;
  revenueIdr: number;
  cogsIdr: number;
  opexIdr: number;
  payrollIdr: number;
  logisticsIdr: number;
  interestExpenseIdr: number;
  capexIdr: number;
  workingCapitalIdr: number;
  totalDebtIdr: number;
}

export interface CompanyExposureProfile {
  importCostSharePct: number;
  usdRevenueSharePct: number;
  usdDebtIdrEq: number;
  floatingRateDebtIdr: number;
  energyShareOfCogsPct: number;
  logisticsShareOfOpexPct: number;
  laborShareOfOpexPct: number;
  demandGdpElasticity: number;
  priceInflationPassThroughPct: number;
  fxHedgeRatioPct: number;
}

export interface MacroShockInputs {
  gdpGrowthDeltaPp: number; // e.g. -1.2 means GDP growth 1.2pp lower than baseline
  inflationDeltaPp: number; // e.g. +1.5 means CPI inflation +1.5pp higher
  fxDepreciationPct: number; // e.g. +5.0 means IDR weakens 5% vs USD
  interestRateDeltaBps: number; // e.g. +100 bps (+1.0%)
  commodityEnergyDeltaPct: number; // e.g. +15% oil/coal/energy shock
  wageGrowthDeltaPp: number; // e.g. +2.0pp wage growth shock
}

export interface FinancialImpactResult {
  baseline: {
    revenueIdr: number;
    cogsIdr: number;
    grossProfitIdr: number;
    opexIdr: number;
    ebitdaIdr: number;
    interestExpenseIdr: number;
    netIncomeIdr: number;
    operatingCashFlowIdr: number;
    workingCapitalIdr: number;
    capexIdr: number;
  };
  impacted: {
    revenueIdr: number;
    cogsIdr: number;
    grossProfitIdr: number;
    opexIdr: number;
    ebitdaIdr: number;
    interestExpenseIdr: number;
    netIncomeIdr: number;
    operatingCashFlowIdr: number;
    workingCapitalIdr: number;
    capexIdr: number;
  };
  attribution: Array<{
    driver: string;
    transmissionChannel: string;
    revenueDeltaIdr: number;
    cogsDeltaIdr: number;
    opexDeltaIdr: number;
    interestDeltaIdr: number;
    ebitdaDeltaIdr: number;
    netIncomeDeltaIdr: number;
  }>;
  ratios: {
    baselineGrossMarginPct: number;
    impactedGrossMarginPct: number;
    baselineEbitdaMarginPct: number;
    impactedEbitdaMarginPct: number;
    baselineNetMarginPct: number;
    impactedNetMarginPct: number;
    baselineInterestCoverage: number;
    impactedInterestCoverage: number;
    baselineDebtToEbitda: number;
    impactedDebtToEbitda: number;
  };
  reconciliationDiffIdr: number;
  methodologyVersion: string;
}

function round2(v: number): number {
  return Math.round((v + Number.EPSILON) * 100) / 100;
}

function round4(v: number): number {
  return Math.round((v + Number.EPSILON) * 10000) / 10000;
}

export function calculateMacroToFinancialImpact(
  base: BaselineFinancials,
  exposure: CompanyExposureProfile,
  shocks: MacroShockInputs,
  effectiveTaxRate = 0.22
): FinancialImpactResult {
  const baseGrossProfit = base.revenueIdr - base.cogsIdr;
  const baseEbitda = baseGrossProfit - base.opexIdr;
  const baseEbt = baseEbitda - base.interestExpenseIdr;
  const baseTax = Math.max(0, baseEbt * effectiveTaxRate);
  const baseNetIncome = baseEbt - baseTax;
  const baseWorkingCapitalImpact = 0;
  const baseOcf = baseEbitda - baseTax - base.interestExpenseIdr * 0.85;

  // 1. GDP -> Demand Volume -> Revenue & Variable Cost
  const demandVolPct = (shocks.gdpGrowthDeltaPp / 100) * exposure.demandGdpElasticity;
  const gdpRevenueDelta = base.revenueIdr * demandVolPct;
  const gdpVariableCogsDelta = base.cogsIdr * 0.65 * demandVolPct;
  const gdpEbitdaDelta = gdpRevenueDelta - gdpVariableCogsDelta;

  // 2. Inflation -> Purchasing Power / Pricing Pass-Through -> Revenue & Non-Energy Opex
  const pricePassThrough = (shocks.inflationDeltaPp / 100) * (exposure.priceInflationPassThroughPct / 100);
  const purchasingPowerDrag = shocks.inflationDeltaPp > 0 ? -(shocks.inflationDeltaPp / 100) * 0.25 : 0;
  const inflationRevDelta = base.revenueIdr * (pricePassThrough + purchasingPowerDrag);
  const inflationCogsDelta = base.cogsIdr * (1 - exposure.energyShareOfCogsPct / 100) * (shocks.inflationDeltaPp / 100) * 0.45;
  const inflationOpexDelta =
    (base.opexIdr - base.payrollIdr - base.logisticsIdr) * (shocks.inflationDeltaPp / 100) * 0.6;
  const inflationEbitdaDelta = inflationRevDelta - inflationCogsDelta - inflationOpexDelta;

  // 3. FX (USD/IDR) -> Unhedged Import Cost -> COGS + Natural USD Revenue Hedge + FX Debt Interest/Translation
  const fxPct = shocks.fxDepreciationPct / 100;
  const unhedgedRatio = 1 - Math.min(100, Math.max(0, exposure.fxHedgeRatioPct)) / 100;
  const fxRevenueDelta = base.revenueIdr * (exposure.usdRevenueSharePct / 100) * fxPct;
  const fxCogsDelta = base.cogsIdr * (exposure.importCostSharePct / 100) * fxPct * unhedgedRatio;
  const fxDebtInterestDelta = exposure.usdDebtIdrEq * 0.055 * fxPct * unhedgedRatio;
  const fxEbitdaDelta = fxRevenueDelta - fxCogsDelta;

  // 4. Commodity & Energy -> Energy COGS & Logistics OPEX -> EBITDA
  const energyPct = shocks.commodityEnergyDeltaPct / 100;
  const commodityCogsDelta = base.cogsIdr * (exposure.energyShareOfCogsPct / 100) * energyPct;
  const commodityLogisticsDelta = base.logisticsIdr * 0.62 * energyPct;
  const commodityEbitdaDelta = -(commodityCogsDelta + commodityLogisticsDelta);

  // 5. Wage Growth -> Payroll -> OPEX -> EBITDA
  const wagePct = shocks.wageGrowthDeltaPp / 100;
  const wageOpexDelta = base.payrollIdr * wagePct;
  const wageEbitdaDelta = -wageOpexDelta;

  // 6. Interest Rate -> Floating Debt Interest Expense -> Net Income
  const ratePct = shocks.interestRateDeltaBps / 10000;
  const rateInterestDelta = exposure.floatingRateDebtIdr * ratePct;

  const totalRevDelta = gdpRevenueDelta + inflationRevDelta + fxRevenueDelta;
  const totalCogsDelta = gdpVariableCogsDelta + inflationCogsDelta + fxCogsDelta + commodityCogsDelta;
  const totalOpexDelta = inflationOpexDelta + commodityLogisticsDelta + wageOpexDelta;
  const totalInterestDelta = fxDebtInterestDelta + rateInterestDelta;

  const impactedRevenue = base.revenueIdr + totalRevDelta;
  const impactedCogs = base.cogsIdr + totalCogsDelta;
  const impactedGrossProfit = impactedRevenue - impactedCogs;
  const impactedOpex = base.opexIdr + totalOpexDelta;
  const impactedEbitda = impactedGrossProfit - impactedOpex;
  const impactedInterest = Math.max(0, base.interestExpenseIdr + totalInterestDelta);
  const impactedEbt = impactedEbitda - impactedInterest;
  const impactedTax = Math.max(0, impactedEbt * effectiveTaxRate);
  const impactedNetIncome = impactedEbt - impactedTax;

  // Working capital expands with higher COGS/inflation and FX import cost
  const wcDelta = (totalCogsDelta * 0.18) + (totalRevDelta * 0.12) + baseWorkingCapitalImpact;
  const impactedWorkingCapital = base.workingCapitalIdr + wcDelta;
  const impactedCapex = base.capexIdr * (1 - Math.max(0, shocks.interestRateDeltaBps / 10000) * 1.5);
  const impactedOcf = impactedEbitda - impactedTax - impactedInterest * 0.85 - wcDelta;

  // Attribution tax shield factor on pre-tax net income
  const ebtDelta = (impactedEbitda - baseEbitda) - (impactedInterest - base.interestExpenseIdr);
  const totalTaxDelta = impactedTax - baseTax;
  const effectiveTaxFactor = ebtDelta !== 0 ? 1 - totalTaxDelta / ebtDelta : 1 - effectiveTaxRate;

  const attribution = [
    {
      driver: "GDP & Permintaan",
      transmissionChannel: "GDP → Demand Elasticity → Volume Revenue & Variable COGS",
      revenueDeltaIdr: round2(gdpRevenueDelta),
      cogsDeltaIdr: round2(gdpVariableCogsDelta),
      opexDeltaIdr: 0,
      interestDeltaIdr: 0,
      ebitdaDeltaIdr: round2(gdpEbitdaDelta),
      netIncomeDeltaIdr: round2(gdpEbitdaDelta * effectiveTaxFactor),
    },
    {
      driver: "Inflasi & Pricing Power",
      transmissionChannel: "CPI → Pass-Through Pricing & Non-Energy Cost Inflation",
      revenueDeltaIdr: round2(inflationRevDelta),
      cogsDeltaIdr: round2(inflationCogsDelta),
      opexDeltaIdr: round2(inflationOpexDelta),
      interestDeltaIdr: 0,
      ebitdaDeltaIdr: round2(inflationEbitdaDelta),
      netIncomeDeltaIdr: round2(inflationEbitdaDelta * effectiveTaxFactor),
    },
    {
      driver: "Kurs USD/IDR (FX)",
      transmissionChannel: "FX → Unhedged Import Cost → Inventory/COGS & Natural Revenue Hedge",
      revenueDeltaIdr: round2(fxRevenueDelta),
      cogsDeltaIdr: round2(fxCogsDelta),
      opexDeltaIdr: 0,
      interestDeltaIdr: round2(fxDebtInterestDelta),
      ebitdaDeltaIdr: round2(fxEbitdaDelta),
      netIncomeDeltaIdr: round2((fxEbitdaDelta - fxDebtInterestDelta) * effectiveTaxFactor),
    },
    {
      driver: "Komoditas & Energi",
      transmissionChannel: "Oil/Coal/Energy → Manufacturing Energy COGS & Logistics OPEX",
      revenueDeltaIdr: 0,
      cogsDeltaIdr: round2(commodityCogsDelta),
      opexDeltaIdr: round2(commodityLogisticsDelta),
      interestDeltaIdr: 0,
      ebitdaDeltaIdr: round2(commodityEbitdaDelta),
      netIncomeDeltaIdr: round2(commodityEbitdaDelta * effectiveTaxFactor),
    },
    {
      driver: "Upah & Tenaga Kerja",
      transmissionChannel: "Wage Growth → Payroll → OPEX → EBITDA",
      revenueDeltaIdr: 0,
      cogsDeltaIdr: 0,
      opexDeltaIdr: round2(wageOpexDelta),
      interestDeltaIdr: 0,
      ebitdaDeltaIdr: round2(wageEbitdaDelta),
      netIncomeDeltaIdr: round2(wageEbitdaDelta * effectiveTaxFactor),
    },
    {
      driver: "Suku Bunga (BI/Fed)",
      transmissionChannel: "Policy Rate → Floating Debt Cost → Interest Expense → Net Income",
      revenueDeltaIdr: 0,
      cogsDeltaIdr: 0,
      opexDeltaIdr: 0,
      interestDeltaIdr: round2(rateInterestDelta),
      ebitdaDeltaIdr: 0,
      netIncomeDeltaIdr: round2(-rateInterestDelta * effectiveTaxFactor),
    },
  ];

  const sumEbitdaAttr = attribution.reduce((s, a) => s + a.ebitdaDeltaIdr, 0);
  const actualEbitdaDelta = round2(impactedEbitda - baseEbitda);
  const reconciliationDiffIdr = round2(actualEbitdaDelta - sumEbitdaAttr);

  return {
    baseline: {
      revenueIdr: round2(base.revenueIdr),
      cogsIdr: round2(base.cogsIdr),
      grossProfitIdr: round2(baseGrossProfit),
      opexIdr: round2(base.opexIdr),
      ebitdaIdr: round2(baseEbitda),
      interestExpenseIdr: round2(base.interestExpenseIdr),
      netIncomeIdr: round2(baseNetIncome),
      operatingCashFlowIdr: round2(baseOcf),
      workingCapitalIdr: round2(base.workingCapitalIdr),
      capexIdr: round2(base.capexIdr),
    },
    impacted: {
      revenueIdr: round2(impactedRevenue),
      cogsIdr: round2(impactedCogs),
      grossProfitIdr: round2(impactedGrossProfit),
      opexIdr: round2(impactedOpex),
      ebitdaIdr: round2(impactedEbitda),
      interestExpenseIdr: round2(impactedInterest),
      netIncomeIdr: round2(impactedNetIncome),
      operatingCashFlowIdr: round2(impactedOcf),
      workingCapitalIdr: round2(impactedWorkingCapital),
      capexIdr: round2(impactedCapex),
    },
    attribution,
    ratios: {
      baselineGrossMarginPct: base.revenueIdr > 0 ? round4((baseGrossProfit / base.revenueIdr) * 100) : 0,
      impactedGrossMarginPct: impactedRevenue > 0 ? round4((impactedGrossProfit / impactedRevenue) * 100) : 0,
      baselineEbitdaMarginPct: base.revenueIdr > 0 ? round4((baseEbitda / base.revenueIdr) * 100) : 0,
      impactedEbitdaMarginPct: impactedRevenue > 0 ? round4((impactedEbitda / impactedRevenue) * 100) : 0,
      baselineNetMarginPct: base.revenueIdr > 0 ? round4((baseNetIncome / base.revenueIdr) * 100) : 0,
      impactedNetMarginPct: impactedRevenue > 0 ? round4((impactedNetIncome / impactedRevenue) * 100) : 0,
      baselineInterestCoverage: base.interestExpenseIdr > 0 ? round4(baseEbitda / base.interestExpenseIdr) : 99,
      impactedInterestCoverage: impactedInterest > 0 ? round4(impactedEbitda / impactedInterest) : 99,
      baselineDebtToEbitda: baseEbitda > 0 ? round4(base.totalDebtIdr / baseEbitda) : 99,
      impactedDebtToEbitda: impactedEbitda > 0 ? round4(base.totalDebtIdr / impactedEbitda) : 99,
    },
    reconciliationDiffIdr,
    methodologyVersion: "1.0.0-mfi",
  };
}
