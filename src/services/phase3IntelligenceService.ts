import { and, asc, eq } from "drizzle-orm";
import { db } from "../db/index.ts";
import {
  coaAccounts,
  companies,
  companyEconomicExposures,
  economicDataQualityResults,
  economicIndicators,
  economicObservations,
  glSnapshots,
} from "../db/schema.ts";
import { buildFinanceOsAdapterMappings } from "../engines/financeOsAdapters.ts";
import {
  CompanyNarrativeContext,
  generateModuleNarrative,
} from "../engines/narrativeEngine.ts";
import {
  PHASE3_MODULES,
  Phase3ModuleId,
  buildUniversalModuleAnalysis,
  calcCommodityProcurementImpact,
  calcGdpNowcastAndDemand,
  calcGlobalContagionIndex,
  calcIndustryMarginAndBenchmark,
  calcUnitLaborCostImpact,
  evaluateCrossModuleLinks,
} from "../engines/phase3DomainAnalytics.ts";
import { ensureSeedData } from "./seed.ts";

export interface Phase3MetadataRow {
  indicatorId: string;
  indicatorCode: string;
  indicatorName: string;
  country: string;
  region: string;
  source: string;
  unit: string;
  frequency: string;
  observationDate: string;
  publicationDate: string | null;
  retrievalDate: string;
  value: number | null;
  currency: string | null;
  seasonalAdjustmentStatus: string;
  vintageIdentifier: string | null;
  revisionNumber: number;
  dataQualityStatus: string;
  overallQualityScore: number | null;
}

function inferCurrency(unit: string, country: string): string | null {
  if (unit.includes("IDR")) return "IDR";
  if (unit.includes("USD")) return "USD";
  if (unit.includes("EUR")) return "EUR";
  if (unit.includes("CNY")) return "CNY";
  if (unit.includes("SGD")) return "SGD";
  if (country === "IDN") return "IDR (Index/Rate)";
  return null;
}

export async function listPhase3ModulesOverview() {
  await ensureSeedData();
  const indicators = await db.select().from(economicIndicators);
  const dqRows = await db.select().from(economicDataQualityResults);
  const dqByInd = new Map(dqRows.map((d) => [d.indicatorId, d]));

  const latestByCode = new Map<
    string,
    { date: string; value: number; unit: string; source: string; qualityScore: number | null }
  >();

  for (const ind of indicators) {
    const rows = await db
      .select()
      .from(economicObservations)
      .where(eq(economicObservations.indicatorId, ind.id))
      .orderBy(asc(economicObservations.observationDate));
    const last = rows[rows.length - 1];
    const dq = dqByInd.get(ind.id);
    if (last) {
      latestByCode.set(ind.code, {
        date: last.observationDate,
        value: Number(last.value),
        unit: ind.unit,
        source: last.sourceAttribution,
        qualityScore: dq ? Number(dq.overallQualityScore) : null,
      });
    }
  }

  return PHASE3_MODULES.map((m) => {
    const primary = latestByCode.get(m.primaryIndicatorCode) ?? null;
    const supportedCount = [m.primaryIndicatorCode, ...m.supportingCodes].filter((c) =>
      latestByCode.has(c)
    ).length;
    return {
      ...m,
      primaryLatest: primary,
      indicatorsCovered: supportedCount,
      totalLinkedIndicators: 1 + m.supportingCodes.length,
    };
  });
}

export async function getPhase3ModuleIntelligence(params: {
  moduleId: Phase3ModuleId;
  companyId?: string | null;
}) {
  await ensureSeedData();
  const moduleDef =
    PHASE3_MODULES.find((m) => m.moduleId === params.moduleId) ?? PHASE3_MODULES[0];

  const allIndicators = await db.select().from(economicIndicators);
  const dqRows = await db.select().from(economicDataQualityResults);
  const dqByInd = new Map(dqRows.map((d) => [d.indicatorId, d]));

  const seriesByCode: Record<
    string,
    Array<{
      date: string;
      value: number;
      publicationDate?: string | null;
      vintageDate?: string | null;
      revisionNumber?: number;
      isRevised?: boolean;
      validationStatus?: string;
      qualityStatus?: string;
      sourceAttribution?: string;
      updatedAt?: Date;
    }>
  > = {};

  const indicatorMetaByCode: Record<
    string,
    { name: string; unit: string; frequency: string; category: string; sourceCode: string; isLeading: boolean }
  > = {};

  const metadataRows: Phase3MetadataRow[] = [];

  for (const ind of allIndicators) {
    indicatorMetaByCode[ind.code] = {
      name: ind.name,
      unit: ind.unit,
      frequency: ind.frequency,
      category: ind.category,
      sourceCode: ind.sourceCode,
      isLeading: ind.isLeading,
    };

    const obs = await db
      .select()
      .from(economicObservations)
      .where(eq(economicObservations.indicatorId, ind.id))
      .orderBy(asc(economicObservations.observationDate));

    seriesByCode[ind.code] = obs.map((o) => ({
      date: o.observationDate,
      value: Number(o.value),
      publicationDate: o.publicationDate,
      vintageDate: o.vintageDate,
      revisionNumber: o.revisionNumber,
      isRevised: o.isRevised,
      validationStatus: o.validationStatus,
      qualityStatus: o.qualityStatus,
      sourceAttribution: o.sourceAttribution,
      updatedAt: o.updatedAt,
    }));

    const relevantCodes = new Set([moduleDef.primaryIndicatorCode, ...moduleDef.supportingCodes]);
    if (relevantCodes.has(ind.code)) {
      const latest = obs[obs.length - 1];
      const dq = dqByInd.get(ind.id);
      metadataRows.push({
        indicatorId: ind.id,
        indicatorCode: ind.code,
        indicatorName: ind.name,
        country: ind.countryCode,
        region: ind.region,
        source: latest?.sourceAttribution ?? ind.sourceCode,
        unit: ind.unit,
        frequency: ind.frequency,
        observationDate: latest?.observationDate ?? "N/A",
        publicationDate: latest?.publicationDate ?? null,
        retrievalDate: (latest?.updatedAt ?? new Date()).toISOString().slice(0, 10),
        value: latest ? Number(latest.value) : null,
        currency: inferCurrency(ind.unit, ind.countryCode),
        seasonalAdjustmentStatus: ind.seasonalAdjustment,
        vintageIdentifier: latest?.vintageDate ?? "Baseline-Seed",
        revisionNumber: latest?.revisionNumber ?? 0,
        dataQualityStatus: latest?.validationStatus ?? latest?.qualityStatus ?? "verified",
        overallQualityScore: dq ? Number(dq.overallQualityScore) : null,
      });
    }
  }

  // Load company + GL + COA + exposure for financial implication & 13-domain Finance OS adapters
  const allComps = await db.select().from(companies);
  const comp =
    (params.companyId ? allComps.find((c) => c.id === params.companyId) : allComps[0]) ??
    allComps[0] ??
    null;

  let companyNarrativeCtx: CompanyNarrativeContext | undefined;
  let companyProfileForAnalysis:
    | {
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
      }
    | undefined;
  let financeOsBundle = null;

  let glRecord: typeof glSnapshots.$inferSelect | undefined;
  let expRecord: typeof companyEconomicExposures.$inferSelect | undefined;
  let coaList: Array<typeof coaAccounts.$inferSelect> = [];

  if (comp) {
    const [glRow] = await db
      .select()
      .from(glSnapshots)
      .where(and(eq(glSnapshots.companyId, comp.id), eq(glSnapshots.recordLayer, "actual")))
      .limit(1);
    const [expRow] = await db
      .select()
      .from(companyEconomicExposures)
      .where(eq(companyEconomicExposures.companyId, comp.id))
      .limit(1);
    coaList = await db.select().from(coaAccounts).where(eq(coaAccounts.companyId, comp.id));

    glRecord = glRow;
    expRecord = expRow;

    if (glRow && expRow) {
      const rev = Number(glRow.revenueIdr);
      const cogs = Number(glRow.cogsIdr);
      const opex = Number(glRow.opexIdr);
      const ebitda = rev - cogs - opex;
      const ebitdaMarginPct = rev > 0 ? (ebitda / rev) * 100 : Number(comp.ebitdaMarginPct);

      companyNarrativeCtx = {
        companyName: comp.name,
        industry: comp.industry,
        annualRevenueIdr: rev,
        ebitdaIdr: ebitda,
        ebitdaMarginPct,
        cogsIdr: cogs,
        opexIdr: opex,
        interestExpenseIdr: Number(glRow.interestExpenseIdr),
        workingCapitalIdr: Number(glRow.workingCapitalIdr),
        operatingCashFlowIdr: Number(glRow.operatingCashFlowIdr),
        importCostSharePct: Number(expRow.importCostSharePct),
        fxHedgeRatioPct: Number(expRow.fxHedgeRatioPct),
        energyShareOfCogsPct: Number(expRow.energyShareOfCogsPct),
        laborShareOfOpexPct: Number(expRow.laborShareOfOpexPct),
        floatingRateDebtIdr: Number(expRow.floatingRateDebtIdr),
      };

      companyProfileForAnalysis = {
        name: comp.name,
        industry: comp.industry,
        annualRevenueIdr: rev,
        ebitdaMarginPct,
        totalDebtIdr: Number(comp.totalDebtIdr),
        importCostSharePct: Number(expRow.importCostSharePct),
        usdRevenueSharePct: Number(expRow.usdRevenueSharePct),
        energyShareOfCogsPct: Number(expRow.energyShareOfCogsPct),
        laborShareOfOpexPct: Number(expRow.laborShareOfOpexPct),
        fxHedgeRatioPct: Number(expRow.fxHedgeRatioPct),
        floatingRateDebtIdr: Number(expRow.floatingRateDebtIdr),
      };

      const latestOf = (code: string, fallback = 0) => {
        const s = seriesByCode[code] ?? [];
        return s[s.length - 1]?.value ?? fallback;
      };
      const pctDelta = (code: string) => {
        const s = seriesByCode[code] ?? [];
        if (s.length < 2 || s[s.length - 2].value === 0) return 0;
        return ((s[s.length - 1].value / s[s.length - 2].value) - 1) * 100;
      };
      const absDelta = (code: string) => {
        const s = seriesByCode[code] ?? [];
        if (s.length < 2) return 0;
        return s[s.length - 1].value - s[s.length - 2].value;
      };

      financeOsBundle = buildFinanceOsAdapterMappings(
        {
          companyId: comp.id,
          companyName: comp.name,
          period: glRow.period,
          revenueIdr: rev,
          cogsIdr: cogs,
          opexIdr: opex,
          payrollIdr: Number(glRow.payrollIdr),
          logisticsIdr: Number(glRow.logisticsIdr),
          interestExpenseIdr: Number(glRow.interestExpenseIdr),
          operatingCashFlowIdr: Number(glRow.operatingCashFlowIdr),
          workingCapitalIdr: Number(glRow.workingCapitalIdr),
          capexIdr: Number(glRow.capexIdr),
          totalDebtIdr: Number(comp.totalDebtIdr),
          importCostSharePct: Number(expRow.importCostSharePct),
          energyShareOfCogsPct: Number(expRow.energyShareOfCogsPct),
          fxHedgeRatioPct: Number(expRow.fxHedgeRatioPct),
          floatingRateDebtIdr: Number(expRow.floatingRateDebtIdr),
          usdDebtIdrEq: Number(expRow.usdDebtIdrEq),
          coaAccounts: coaList.map((a) => ({
            accountCode: a.accountCode,
            accountName: a.accountName,
            category: a.category,
            macroDriverCode: a.macroDriverCode,
          })),
        },
        {
          fxDeltaPct: pctDelta("FX_USD_IDR") || 1.5,
          inflationDeltaPp: absDelta("IDN_CPI_YOY") || 0.25,
          rateDeltaBps: Math.round((absDelta("IDN_BI_RATE") || 0.25) * 100),
          brentDeltaPct: pctDelta("CMDTY_BRENT") || 4.0,
          wageDeltaPp: absDelta("IDN_WAGE_GROWTH") || 0.4,
          gdpDeltaPp: (latestOf("IDN_GDP_YOY", 5.1) - 5.0),
        }
      );
    }
  }

  const analysis = buildUniversalModuleAnalysis({
    moduleDef,
    seriesByCode,
    indicatorMetaByCode,
    companyContext: companyProfileForAnalysis,
  });

  const crossLinks = evaluateCrossModuleLinks(seriesByCode, moduleDef.moduleId);
  const primaryMetaRow = metadataRows.find((r) => r.indicatorCode === moduleDef.primaryIndicatorCode);

  const narrative = generateModuleNarrative({
    analysis,
    company: companyNarrativeCtx,
    crossLinks,
    sourceAttribution: primaryMetaRow?.source ?? "Official Statistical Registry",
    dataQualityScore: primaryMetaRow?.overallQualityScore ?? undefined,
  });

  // Compute domain-specific deep analytics for Modules 05–09 from live DB series
  const latestVal = (code: string, def = 0) => {
    const s = seriesByCode[code] ?? [];
    return s[s.length - 1]?.value ?? def;
  };
  const baseRev = glRecord ? Number(glRecord.revenueIdr) : 4_850_000_000_000;
  const baseCogs = glRecord ? Number(glRecord.cogsIdr) : 3_298_000_000_000;
  const baseLog = glRecord ? Number(glRecord.logisticsIdr) : 148_992_000_000;
  const basePay = glRecord ? Number(glRecord.payrollIdr) : 260_736_000_000;

  const domainCalculators = {
    commodityProcurement: calcCommodityProcurementImpact({
      baselineCogsIdr: baseCogs,
      baselineLogisticsIdr: baseLog,
      baselineRevenueIdr: baseRev,
      energyShareOfCogsPct: expRecord ? Number(expRecord.energyShareOfCogsPct) : 18,
      brentChangePct: 8,
      coalChangePct: 5,
      cpoChangePct: 4,
      copperChangePct: 6,
    }),
    gdpNowcast: calcGdpNowcastAndDemand({
      consumptionGrowthPct: latestVal("IDN_CONSUMPTION_YOY", 5.1),
      investmentGrowthPct: latestVal("IDN_INVESTMENT_YOY", 5.3),
      pmiManufacturing: latestVal("IDN_PMI_MFG", 53.1),
      globalGdpPct: latestVal("GLB_GDP_YOY", 3.3),
      baselineRevenueIdr: baseRev,
      demandGdpElasticity: expRecord ? Number(expRecord.demandGdpElasticity) : 1.25,
    }),
    unitLaborCost: calcUnitLaborCostImpact({
      nominalWageGrowthPct: latestVal("IDN_WAGE_GROWTH", 5.85),
      cpiInflationPct: latestVal("IDN_CPI_YOY", 2.76),
      unemploymentRatePct: latestVal("IDN_UNEMPLOYMENT", 4.6),
      productivityGrowthPct: 2.8,
      baselinePayrollIdr: basePay,
      baselineRevenueIdr: baseRev,
    }),
    industryBenchmark: calcIndustryMarginAndBenchmark({
      pmiValue: latestVal("IDN_PMI_MFG", 53.1),
      ppiYoYPct: latestVal("IDN_PPI_YOY", 3.4),
      cpiYoYPct: latestVal("IDN_CPI_YOY", 2.76),
      companyPassThroughPct: expRecord ? Number(expRecord.priceInflationPassThroughPct) : 52,
      companyEbitdaMarginPct: comp ? Number(comp.ebitdaMarginPct) : 19.2,
    }),
    globalContagion: calcGlobalContagionIndex({
      usGdpPct: latestVal("USA_GDP_YOY", 2.35),
      chinaGdpPct: latestVal("CHN_GDP_YOY", 4.62),
      globalGdpPct: latestVal("GLB_GDP_YOY", 3.32),
      biRatePct: latestVal("IDN_BI_RATE", 5.0),
      fedRatePct: latestVal("USA_FED_RATE", 3.5),
      fxVolatilityPct: 6.5,
    }),
  };

  // Build aligned Scatter pair for top cross-module link or supporting indicator
  const primarySeries = seriesByCode[moduleDef.primaryIndicatorCode] ?? [];
  const scatterTargetCode =
    crossLinks[0]?.toIndicatorCode !== moduleDef.primaryIndicatorCode
      ? crossLinks[0]?.toIndicatorCode ?? moduleDef.supportingCodes[0]
      : crossLinks[0]?.fromIndicatorCode ?? moduleDef.supportingCodes[0];
  const scatterSeries = scatterTargetCode ? seriesByCode[scatterTargetCode] ?? [] : [];
  const scatterMap = new Map(scatterSeries.map((s) => [s.date, s.value]));
  const scatterPoints = primarySeries
    .filter((p) => scatterMap.has(p.date))
    .map((p) => ({
      date: p.date,
      x: p.value,
      y: scatterMap.get(p.date)!,
    }));

  return {
    module: moduleDef,
    metadataRows,
    analysis,
    narrative,
    crossLinks,
    financeOsMappings: financeOsBundle,
    domainCalculators,
    visualizations: {
      primaryCode: moduleDef.primaryIndicatorCode,
      primarySeries: primarySeries.map((p) => ({ date: p.date, value: p.value })),
      scatterTargetCode: scatterTargetCode ?? null,
      scatterPoints,
    },
  };
}
