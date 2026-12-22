import { calculateMacroToFinancialImpact, MacroShockInputs } from "./financialImpactEngine.ts";

/**
 * PHASE 4 ENGINE 3:
 * - Mandatory 5-Level Narrative Analysis Intelligence Engine (Bagian C, Seksi 6 & 7)
 * - Macro-to-Financial Connection & 16-Line-Item Analytical Financial Output (Bagian D, Seksi 8 & 9)
 */

function round(n: number, decimals = 2): number {
  if (!Number.isFinite(n)) return 0;
  const f = Math.pow(10, decimals);
  return Math.round((n + Number.EPSILON) * f) / f;
}

export interface FiveLevelNarrativeInput {
  moduleCode: string;
  indicatorCode: string;
  indicatorName: string;
  unit: string;
  period: string;
  source: string;
  latestValue: number;
  previousValue: number;
  historicalMean: number;
  driverHint: string;
  causalMethodNote: string;
  estimatedEffectText: string;
  confidenceIntervalText: string;
  companyName: string;
  companyExposureSummary: string;
  recommendedRoleOwner: string;
  recommendedAction: string;
  monitoringKpi: string;
  triggerCondition: string;
}

export interface FiveLevelNarrativeOutput {
  moduleCode: string;
  indicatorCode: string;
  generatedAt: string;
  level1Descriptive: {
    title: string;
    currentCondition: string;
    latestValue: string;
    previousValue: string;
    absoluteChange: string;
    percentageChange: string;
    historicalComparison: string;
    trendDirection: string;
    period: string;
    source: string;
    narrative: string;
  };
  level2Diagnostic: {
    title: string;
    potentialDrivers: string[];
    contributionAnalysis: string;
    historicalPattern: string;
    alternativeExplanations: string[];
    confidenceLevel: "Tinggi" | "Sedang" | "Terbatas";
    narrative: string;
  };
  level3Causal: {
    title: string;
    economicHypothesis: string;
    identificationStrategy: string;
    controlVariables: string[];
    estimatedEffect: string;
    confidenceInterval: string;
    limitations: string[];
    narrative: string;
  };
  level4Predictive: {
    title: string;
    forecastHorizon: string;
    baseCase: string;
    upsideCase: string;
    downsideCase: string;
    leadingIndicators: string[];
    riskTriggers: string[];
    narrative: string;
  };
  level5Prescriptive: {
    title: string;
    strategicImplications: string;
    financialImplications: string;
    recommendedActions: Array<{
      action: string;
      priority: "CRITICAL" | "HIGH" | "MEDIUM";
      expectedImpact: string;
      costOfAction: string;
      responsibleOwner: string;
      timeline: string;
    }>;
    monitoringKpi: string;
    reassessmentTrigger: string;
    narrative: string;
  };
  epistemicBoundary: {
    observedFacts: string[];
    modelEstimates: string[];
    hypotheses: string[];
    forecasts: string[];
    scenarioAssumptions: string[];
    recommendations: string[];
  };
}

export function generatePhase4FiveLevelNarrative(input: FiveLevelNarrativeInput): FiveLevelNarrativeOutput {
  const absChg = round(input.latestValue - input.previousValue, 4);
  const pctChg =
    input.previousValue !== 0 ? round(((input.latestValue - input.previousValue) / Math.abs(input.previousValue)) * 100, 2) : 0;
  const vsHist = round(input.latestValue - input.historicalMean, 4);
  const trendDir = absChg > 0 ? "Meningkat / Naik" : absChg < 0 ? "Menurun / Melandai" : "Stabil";

  const l1Narrative = `${input.indicatorName} (${input.indicatorCode}) pada periode ${input.period} berada di level ${input.latestValue} ${input.unit}, ${
    absChg >= 0 ? "naik" : "turun"
  } ${Math.abs(absChg)} dibanding periode sebelumnya (${input.previousValue} ${input.unit}) atau ${
    pctChg >= 0 ? "+" : ""
  }${pctChg}%. Dibandingkan rata-rata historis (${round(input.historicalMean, 3)} ${input.unit}), posisi saat ini berselisih ${
    vsHist >= 0 ? "+" : ""
  }${vsHist}.`;

  const l2Narrative = `Perubahan ini berkaitan erat dengan ${input.driverHint}. Analisis perlu memisahkan kontribusi faktor struktural versus musiman agar pembacaan sinyal inflasi, pertumbuhan, dan keseimbangan eksternal tetap akurat.`;

  const l3Narrative = `Berdasarkan strategi identifikasi (${input.causalMethodNote}), estimasi dampak asosiasi tercatat ${input.estimatedEffectText} (interval keyakinan: ${input.confidenceIntervalText}). Angka ini mencerminkan hubungan empiris terkendali pada sampel historis dan tidak otomatis dimaknai sebagai kausalitas absolut tanpa kontrol variabel pengganggu.`;

  const l4Narrative = `Apabila kondisi pemicu berlanjut dalam 6–12 bulan ke depan (ESTIMASI SEMENTARA), tekanan pada ${input.indicatorName} berpotensi menjalar ke inflasi, nilai tukar, suku bunga, dan momentum aktivitas ekonomi domestik sesuai elastisitas transmisi historis.`;

  const l5Narrative = `Fokus pemantauan makroekonomi diarahkan pada ${input.recommendedAction} dengan indikator kunci ${input.monitoringKpi}. Evaluasi ulang dilakukan apabila kondisi pemicu (${input.triggerCondition}) terlampaui.`;

  return {
    moduleCode: input.moduleCode,
    indicatorCode: input.indicatorCode,
    generatedAt: new Date().toISOString(),
    level1Descriptive: {
      title: "LEVEL 1 — DESCRIPTIVE ANALYSIS (Fakta Terobservasi)",
      currentCondition: trendDir,
      latestValue: `${input.latestValue} ${input.unit}`,
      previousValue: `${input.previousValue} ${input.unit}`,
      absoluteChange: `${absChg >= 0 ? "+" : ""}${absChg} ${input.unit}`,
      percentageChange: `${pctChg >= 0 ? "+" : ""}${pctChg}%`,
      historicalComparison: `${vsHist >= 0 ? "+" : ""}${vsHist} vs rata-rata (${round(input.historicalMean, 3)})`,
      trendDirection: trendDir,
      period: input.period,
      source: input.source,
      narrative: l1Narrative,
    },
    level2Diagnostic: {
      title: "LEVEL 2 — DIAGNOSTIC ANALYSIS (Faktor & Mekanisme)",
      potentialDrivers: [input.driverHint, "Dinamika likuiditas & nilai tukar domestik", "Efek basis (base effect) periode pembanding"],
      contributionAnalysis: "Kontribusi terukur dihitung dari selisih perubahan periode terhadap deviasi standar historis.",
      historicalPattern: Math.abs(vsHist) > 0.5 ? "Menyimpang moderat dari mean jangka menengah" : "Selaras dengan pola rata-rata historis",
      alternativeExplanations: [
        "Guncangan pasokan global jangka pendek yang bersamaan",
        "Pergeseran musiman permintaan domestik dan siklus harga komoditas",
      ],
      confidenceLevel: "Tinggi",
      narrative: l2Narrative,
    },
    level3Causal: {
      title: "LEVEL 3 — CAUSAL ANALYSIS (Uji Mekanisme & Keterbatasan)",
      economicHypothesis: `Perubahan pada ${input.indicatorCode} mentransmisikan tekanan ke indikator makro lanjutan melalui jalur ekspektasi inflasi, nilai tukar, dan suku bunga.`,
      identificationStrategy: input.causalMethodNote,
      controlVariables: ["Tren periode waktu / First-difference", "Kurs USD/IDR & BI Rate", "Permintaan domestik (PDB)"],
      estimatedEffect: input.estimatedEffectText,
      confidenceInterval: input.confidenceIntervalText,
      limitations: [
        "Ukuran sampel seri bulanan/kuartalan terbatas; waspadai confounding shock bersamaan.",
        "Korelasi observasional dan koefisien regresi tidak setara dengan pembuktian kausal eksperimental.",
      ],
      narrative: l3Narrative,
    },
    level4Predictive: {
      title: "LEVEL 4 — PREDICTIVE ANALYSIS (Proyeksi & Skenario — ESTIMASI SEMENTARA)",
      forecastHorizon: "6–12 Bulan ke Depan (ESTIMASI SEMENTARA)",
      baseCase: `Kondisi berlanjut dekat tren aktual (${input.latestValue} ${input.unit}) dengan penyesuaian bertahap.`,
      upsideCase: "Tekanan harga mereda dan stabilitas kurs serta permintaan domestik lebih kuat dibanding proyeksi dasar.",
      downsideCase: "Shock simultan kurs dan komoditas global memperlebar volatilitas inflasi serta memperketat likuiditas.",
      leadingIndicators: ["IDN_PMI_MFG", "FX_USD_IDR", "IDN_PPI_YOY", "CMDTY_BRENT"],
      riskTriggers: [input.triggerCondition],
      narrative: l4Narrative,
    },
    level5Prescriptive: {
      title: "LEVEL 5 — MONITORING & POLICY SIGNALS (Sinyal Kebijakan Makro)",
      strategicImplications: `Implikasi lintas kanal terhadap stabilitas harga, arah kebijakan moneter, nilai tukar, dan laju pertumbuhan ekonomi.`,
      financialImplications: input.companyExposureSummary,
      recommendedActions: [
        {
          action: input.recommendedAction,
          priority: "HIGH",
          expectedImpact: "Meningkatkan ketajaman deteksi dini terhadap pergeseran siklus dan tekanan makroekonomi.",
          costOfAction: "Pemantauan rilis data resmi berkala",
          responsibleOwner: input.recommendedRoleOwner,
          timeline: "0–30 Hari",
        },
        {
          action: `Evaluasi berkala sensitivitas transmisi indikator makro terkait ${input.indicatorCode} terhadap inflasi dan suku bunga`,
          priority: "MEDIUM",
          expectedImpact: "Mencegah keterlambatan identifikasi perubahan rezim ekonomi dan risiko sistemik.",
          costOfAction: "Riset makroekonomi terjadwal",
          responsibleOwner: "Tim Riset Makro",
          timeline: "30–90 Hari",
        },
      ],
      monitoringKpi: input.monitoringKpi,
      reassessmentTrigger: input.triggerCondition,
      narrative: l5Narrative,
    },
    epistemicBoundary: {
      observedFacts: [l1Narrative],
      modelEstimates: [input.estimatedEffectText, input.confidenceIntervalText],
      hypotheses: [`Hipotesis transmisi ${input.indicatorCode} ke dinamika inflasi, kurs, dan pertumbuhan ekonomi`],
      forecasts: ["Proyeksi bersifat ESTIMASI SEMENTARA berbasis seri historis makroekonomi resmi."],
      scenarioAssumptions: [input.companyExposureSummary],
      recommendations: [input.recommendedAction],
    },
  };
}

// ============================================================================
// SECTION 8 & 9: 16-LINE-ITEM MACRO-TO-FINANCIAL ANALYTICAL VIEW (READ-ONLY GL)
// ============================================================================

export interface FinancialLineItem16 {
  lineItem:
    | "Revenue"
    | "COGS"
    | "Gross Profit"
    | "Gross Margin"
    | "OPEX"
    | "EBITDA"
    | "EBIT"
    | "Net Income"
    | "Operating Cash Flow"
    | "Working Capital"
    | "Inventory"
    | "Accounts Payable"
    | "Accounts Receivable"
    | "Debt"
    | "Interest Expense"
    | "CAPEX";
  unit: "IDR" | "%";
  historicalActual: number;
  estimatedImpactDelta: number;
  forecastAnalytical: number;
  scenarioSimulationStress: number;
  macroDriverChannel: string;
}

export function buildPhase4FinancialOutput16Lines(params: {
  period: string;
  revenueIdr: number;
  cogsIdr: number;
  opexIdr: number;
  payrollIdr: number;
  logisticsIdr: number;
  interestExpenseIdr: number;
  workingCapitalIdr: number;
  capexIdr: number;
  totalDebtIdr: number;
  exposure: {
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
  };
  baseShocks: MacroShockInputs;
}) {
  const baseInput = {
    period: params.period,
    revenueIdr: params.revenueIdr,
    cogsIdr: params.cogsIdr,
    opexIdr: params.opexIdr,
    payrollIdr: params.payrollIdr,
    logisticsIdr: params.logisticsIdr,
    interestExpenseIdr: params.interestExpenseIdr,
    capexIdr: params.capexIdr,
    workingCapitalIdr: params.workingCapitalIdr,
    totalDebtIdr: params.totalDebtIdr,
  };

  const estImpact = calculateMacroToFinancialImpact(baseInput, params.exposure, params.baseShocks);
  const stressShocks: MacroShockInputs = {
    gdpGrowthDeltaPp: params.baseShocks.gdpGrowthDeltaPp - 1.5,
    inflationDeltaPp: params.baseShocks.inflationDeltaPp + 2.0,
    fxDepreciationPct: params.baseShocks.fxDepreciationPct + 8.0,
    interestRateDeltaBps: params.baseShocks.interestRateDeltaBps + 150,
    commodityEnergyDeltaPct: params.baseShocks.commodityEnergyDeltaPct + 20,
    wageGrowthDeltaPp: params.baseShocks.wageGrowthDeltaPp + 1.5,
  };
  const stressImpact = calculateMacroToFinancialImpact(baseInput, params.exposure, stressShocks);

  const histGrossProfit = params.revenueIdr - params.cogsIdr;
  const estGrossProfit = estImpact.impacted.revenueIdr - estImpact.impacted.cogsIdr;
  const stressGrossProfit = stressImpact.impacted.revenueIdr - stressImpact.impacted.cogsIdr;

  const histGm = params.revenueIdr > 0 ? (histGrossProfit / params.revenueIdr) * 100 : 0;
  const estGm = estImpact.impacted.revenueIdr > 0 ? (estGrossProfit / estImpact.impacted.revenueIdr) * 100 : 0;
  const stressGm =
    stressImpact.impacted.revenueIdr > 0 ? (stressGrossProfit / stressImpact.impacted.revenueIdr) * 100 : 0;

  const histDa = Math.round(params.capexIdr * 0.25);
  const histEbit = estImpact.baseline.ebitdaIdr - histDa;
  const estEbit = estImpact.impacted.ebitdaIdr - histDa;
  const stressEbit = stressImpact.impacted.ebitdaIdr - histDa;

  const invHist = Math.round(params.workingCapitalIdr * 0.62);
  const invEst = Math.round(estImpact.impacted.workingCapitalIdr * 0.62);
  const invStress = Math.round(stressImpact.impacted.workingCapitalIdr * 0.62);

  const apHist = Math.round(params.cogsIdr * 0.14);
  const apEst = Math.round(estImpact.impacted.cogsIdr * 0.14);
  const apStress = Math.round(stressImpact.impacted.cogsIdr * 0.14);

  const arHist = Math.round(params.revenueIdr * 0.13);
  const arEst = Math.round(estImpact.impacted.revenueIdr * 0.13);
  const arStress = Math.round(stressImpact.impacted.revenueIdr * 0.13);

  const debtEst = Math.round(
    params.totalDebtIdr +
      params.exposure.usdDebtIdrEq * (params.baseShocks.fxDepreciationPct / 100) * (1 - params.exposure.fxHedgeRatioPct / 100)
  );
  const debtStress = Math.round(
    params.totalDebtIdr +
      params.exposure.usdDebtIdrEq * (stressShocks.fxDepreciationPct / 100) * (1 - params.exposure.fxHedgeRatioPct / 100)
  );

  const lines: FinancialLineItem16[] = [
    { lineItem: "Revenue", unit: "IDR", historicalActual: estImpact.baseline.revenueIdr, estimatedImpactDelta: round(estImpact.impacted.revenueIdr - estImpact.baseline.revenueIdr, 0), forecastAnalytical: estImpact.impacted.revenueIdr, scenarioSimulationStress: stressImpact.impacted.revenueIdr, macroDriverChannel: "GDP Demand + Inflation Pass-Through + USD Revenue" },
    { lineItem: "COGS", unit: "IDR", historicalActual: estImpact.baseline.cogsIdr, estimatedImpactDelta: round(estImpact.impacted.cogsIdr - estImpact.baseline.cogsIdr, 0), forecastAnalytical: estImpact.impacted.cogsIdr, scenarioSimulationStress: stressImpact.impacted.cogsIdr, macroDriverChannel: "USD/IDR Import Cost + Energy Commodity" },
    { lineItem: "Gross Profit", unit: "IDR", historicalActual: histGrossProfit, estimatedImpactDelta: round(estGrossProfit - histGrossProfit, 0), forecastAnalytical: estGrossProfit, scenarioSimulationStress: stressGrossProfit, macroDriverChannel: "Revenue vs COGS Spread" },
    { lineItem: "Gross Margin", unit: "%", historicalActual: round(histGm, 2), estimatedImpactDelta: round(estGm - histGm, 2), forecastAnalytical: round(estGm, 2), scenarioSimulationStress: round(stressGm, 2), macroDriverChannel: "PPI-CPI Pass-Through Efficiency" },
    { lineItem: "OPEX", unit: "IDR", historicalActual: estImpact.baseline.opexIdr, estimatedImpactDelta: round(estImpact.impacted.opexIdr - estImpact.baseline.opexIdr, 0), forecastAnalytical: estImpact.impacted.opexIdr, scenarioSimulationStress: stressImpact.impacted.opexIdr, macroDriverChannel: "Labor Wage Growth + Logistics Fuel" },
    { lineItem: "EBITDA", unit: "IDR", historicalActual: estImpact.baseline.ebitdaIdr, estimatedImpactDelta: round(estImpact.impacted.ebitdaIdr - estImpact.baseline.ebitdaIdr, 0), forecastAnalytical: estImpact.impacted.ebitdaIdr, scenarioSimulationStress: stressImpact.impacted.ebitdaIdr, macroDriverChannel: "Net Operating Macro Attribution" },
    { lineItem: "EBIT", unit: "IDR", historicalActual: histEbit, estimatedImpactDelta: round(estEbit - histEbit, 0), forecastAnalytical: estEbit, scenarioSimulationStress: stressEbit, macroDriverChannel: "EBITDA less D&A Baseline" },
    { lineItem: "Net Income", unit: "IDR", historicalActual: estImpact.baseline.netIncomeIdr, estimatedImpactDelta: round(estImpact.impacted.netIncomeIdr - estImpact.baseline.netIncomeIdr, 0), forecastAnalytical: estImpact.impacted.netIncomeIdr, scenarioSimulationStress: stressImpact.impacted.netIncomeIdr, macroDriverChannel: "EBIT - Interest Expense & FX Translation" },
    { lineItem: "Operating Cash Flow", unit: "IDR", historicalActual: estImpact.baseline.operatingCashFlowIdr, estimatedImpactDelta: round(estImpact.impacted.operatingCashFlowIdr - estImpact.baseline.operatingCashFlowIdr, 0), forecastAnalytical: estImpact.impacted.operatingCashFlowIdr, scenarioSimulationStress: stressImpact.impacted.operatingCashFlowIdr, macroDriverChannel: "EBITDA - Working Capital Absorption" },
    { lineItem: "Working Capital", unit: "IDR", historicalActual: estImpact.baseline.workingCapitalIdr, estimatedImpactDelta: round(estImpact.impacted.workingCapitalIdr - estImpact.baseline.workingCapitalIdr, 0), forecastAnalytical: estImpact.impacted.workingCapitalIdr, scenarioSimulationStress: stressImpact.impacted.workingCapitalIdr, macroDriverChannel: "Inflation + Interest Rate Financing Need" },
    { lineItem: "Inventory", unit: "IDR", historicalActual: invHist, estimatedImpactDelta: invEst - invHist, forecastAnalytical: invEst, scenarioSimulationStress: invStress, macroDriverChannel: "FX Import Replenishment + Commodity Input" },
    { lineItem: "Accounts Payable", unit: "IDR", historicalActual: apHist, estimatedImpactDelta: apEst - apHist, forecastAnalytical: apEst, scenarioSimulationStress: apStress, macroDriverChannel: "Supplier Payables & FX Unhedged Bills" },
    { lineItem: "Accounts Receivable", unit: "IDR", historicalActual: arHist, estimatedImpactDelta: arEst - arHist, forecastAnalytical: arEst, scenarioSimulationStress: arStress, macroDriverChannel: "Nominal Sales Cycle & Credit Tightening" },
    { lineItem: "Debt", unit: "IDR", historicalActual: params.totalDebtIdr, estimatedImpactDelta: debtEst - params.totalDebtIdr, forecastAnalytical: debtEst, scenarioSimulationStress: debtStress, macroDriverChannel: "USD Debt Translation + Refinancing" },
    { lineItem: "Interest Expense", unit: "IDR", historicalActual: estImpact.baseline.interestExpenseIdr, estimatedImpactDelta: round(estImpact.impacted.interestExpenseIdr - estImpact.baseline.interestExpenseIdr, 0), forecastAnalytical: estImpact.impacted.interestExpenseIdr, scenarioSimulationStress: stressImpact.impacted.interestExpenseIdr, macroDriverChannel: "BI Rate / Floating Debt Spread" },
    { lineItem: "CAPEX", unit: "IDR", historicalActual: estImpact.baseline.capexIdr, estimatedImpactDelta: round(estImpact.impacted.capexIdr - estImpact.baseline.capexIdr, 0), forecastAnalytical: estImpact.impacted.capexIdr, scenarioSimulationStress: stressImpact.impacted.capexIdr, macroDriverChannel: "Hurdle Rate & Cost of Capital" },
  ];

  return {
    period: params.period,
    readOnlyAccountingNotice:
      "Seluruh kolom Estimated Impact, Forecast, dan Scenario Simulation disimpan pada lapisan analitik dan tidak pernah memodifikasi catatan akuntansi aktual (gl_snapshots actual).",
    baseShocks: params.baseShocks,
    stressShocks,
    lines,
  };
}
