import { asc, desc, eq } from "drizzle-orm";
import { db } from "../db/index.ts";
import {
  economicAlerts,
  economicDataQualityResults,
  economicDataVintages,
  economicIndicators,
  economicObservations,
  economicRevisions,
  economicSources,
  forecastRuns,
} from "../db/schema.ts";
import {
  buildEconomicTransmissionGraph,
  computeCrossAssetSensitivity,
  computeDebtSustainability,
  computeGrowthInflationRegime,
  computeRecessionProbability,
  computeTaylorRuleProxy,
  MACRO_SHOCK_PRESETS,
  MacroShockInput,
  runMacroShockSimulation,
  SeriesPoint,
} from "../engines/macroOsIntelligenceEngine.ts";
import {
  classifySourceProvenance,
  DATA_SOURCE_REGISTRY,
  MACRO_HUB_REGISTRY,
} from "../lib/macroHubRegistry.ts";
import { ensureSeedData } from "./seed.ts";

interface LoadedDataset {
  indicators: Array<{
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
    externalSeriesId: string | null;
    isLeading: boolean;
    description: string | null;
    latestValue: number | null;
    previousValue: number | null;
    latestDate: string | null;
    delta: number | null;
    surprise: number | null;
    sourceAttribution: string | null;
    provenanceType: ReturnType<typeof classifySourceProvenance>;
    qualityScore: number | null;
    staleFlag: boolean;
    observationCount: number;
  }>;
  seriesByCode: Record<string, SeriesPoint[]>;
  metaByCode: Record<string, { name: string; category: string; unit: string }>;
}

async function loadCanonicalMacroDataset(): Promise<LoadedDataset> {
  await ensureSeedData();

  const [indRows, obsRows, dqRows] = await Promise.all([
    db.select().from(economicIndicators).orderBy(asc(economicIndicators.code)),
    db.select().from(economicObservations).orderBy(asc(economicObservations.observationDate)),
    db.select().from(economicDataQualityResults),
  ]);

  const obsByIndId = new Map<string, typeof obsRows>();
  for (const obs of obsRows) {
    const arr = obsByIndId.get(obs.indicatorId) ?? [];
    arr.push(obs);
    obsByIndId.set(obs.indicatorId, arr);
  }

  const dqByIndId = new Map<string, (typeof dqRows)[number]>();
  for (const dq of dqRows) {
    dqByIndId.set(dq.indicatorId, dq);
  }

  const seriesByCode: Record<string, SeriesPoint[]> = {};
  const metaByCode: Record<string, { name: string; category: string; unit: string }> = {};

  const indicators = indRows.map((ind) => {
    const list = obsByIndId.get(ind.id) ?? [];
    const latest = list[list.length - 1];
    const prev = list.length > 1 ? list[list.length - 2] : undefined;
    const latestVal = latest ? Number(latest.value) : null;
    const prevVal = prev ? Number(prev.value) : null;
    const consensus = latest?.consensusValue ? Number(latest.consensusValue) : null;
    const dq = dqByIndId.get(ind.id);

    seriesByCode[ind.code] = list.map((o) => ({
      date: o.observationDate,
      value: Number(o.value),
    }));
    metaByCode[ind.code] = {
      name: ind.name,
      category: ind.category,
      unit: ind.unit,
    };

    return {
      id: ind.id,
      code: ind.code,
      name: ind.name,
      nameEn: ind.nameEn,
      category: ind.category,
      subCategory: ind.subCategory,
      countryCode: ind.countryCode,
      region: ind.region,
      unit: ind.unit,
      frequency: ind.frequency,
      sourceCode: ind.sourceCode,
      externalSeriesId: ind.externalSeriesId,
      isLeading: ind.isLeading,
      description: ind.description,
      latestValue: latestVal,
      previousValue: prevVal,
      latestDate: latest?.observationDate ?? null,
      delta: latestVal !== null && prevVal !== null ? Number((latestVal - prevVal).toFixed(4)) : null,
      surprise:
        latestVal !== null && consensus !== null ? Number((latestVal - consensus).toFixed(4)) : null,
      sourceAttribution: latest?.sourceAttribution ?? null,
      provenanceType: classifySourceProvenance(ind.sourceCode, latest?.sourceAttribution),
      qualityScore: dq ? Number(dq.overallQualityScore) : null,
      staleFlag: dq ? dq.staleFlag : false,
      observationCount: list.length,
    };
  });

  return { indicators, seriesByCode, metaByCode };
}

export async function getAllMacroHubsSummary() {
  const dataset = await loadCanonicalMacroDataset();
  const indByCode = new Map(dataset.indicators.map((i) => [i.code, i]));

  const hubs = MACRO_HUB_REGISTRY.map((hub) => {
    const matchedCodes = new Set<string>(hub.primaryIndicatorCodes);
    for (const ind of dataset.indicators) {
      if (hub.categories.includes(ind.category) && (hub.countries.includes(ind.countryCode) || hub.id === "hub_01_global_macro")) {
        matchedCodes.add(ind.code);
      }
    }
    const indicators = Array.from(matchedCodes)
      .map((c) => indByCode.get(c))
      .filter((x): x is NonNullable<typeof x> => Boolean(x));

    const liveApiCount = indicators.filter((i) => i.provenanceType === "official_live_api").length;
    const proxyCount = indicators.filter((i) => i.provenanceType === "proxy").length;
    const latestDate =
      indicators
        .map((i) => i.latestDate)
        .filter((d): d is string => Boolean(d))
        .sort()
        .slice(-1)[0] ?? null;

    const avgQuality =
      indicators.length > 0
        ? Math.round(
            indicators.reduce((sum, i) => sum + (i.qualityScore ?? 90), 0) / indicators.length
          )
        : 0;

    return {
      ...hub,
      indicatorCount: indicators.length,
      liveApiCount,
      referenceCount: indicators.length - liveApiCount - proxyCount,
      proxyCount,
      latestDate,
      avgQualityScore: avgQuality,
      headlineIndicators: indicators.slice(0, 4).map((i) => ({
        code: i.code,
        name: i.name,
        latestValue: i.latestValue,
        unit: i.unit,
        delta: i.delta,
        provenanceType: i.provenanceType,
      })),
    };
  });

  return {
    totalIndicators: dataset.indicators.length,
    liveApiIndicators: dataset.indicators.filter((i) => i.provenanceType === "official_live_api").length,
    verifiedLiveProviders: DATA_SOURCE_REGISTRY.filter((s) => s.runtimeStatus === "live_verified").length,
    totalRegisteredProviders: DATA_SOURCE_REGISTRY.length,
    hubs,
  };
}

export async function getMacroHubDossier(hubId: string) {
  const hub = MACRO_HUB_REGISTRY.find((h) => h.id === hubId);
  if (!hub) return null;

  const dataset = await loadCanonicalMacroDataset();
  const indByCode = new Map(dataset.indicators.map((i) => [i.code, i]));

  const matchedCodes = new Set<string>(hub.primaryIndicatorCodes);
  for (const ind of dataset.indicators) {
    if (hub.categories.includes(ind.category) && (hub.countries.includes(ind.countryCode) || hub.id === "hub_01_global_macro")) {
      matchedCodes.add(ind.code);
    }
  }
  const indicators = Array.from(matchedCodes)
    .map((c) => indByCode.get(c))
    .filter((x): x is NonNullable<typeof x> => Boolean(x));

  const seriesByCode: Record<string, SeriesPoint[]> = {};
  for (const ind of indicators) {
    seriesByCode[ind.code] = dataset.seriesByCode[ind.code] ?? [];
  }

  const transmission = buildEconomicTransmissionGraph({
    seriesByCode: dataset.seriesByCode,
    metaByCode: dataset.metaByCode,
    focusCodes: Array.from(
      new Set([...indicators.map((i) => i.code), "IDN_CPI_YOY", "IDN_BI_RATE", "FX_USD_IDR", "IDN_GDP_YOY"])
    ),
    minAbsCorrelation: 0.25,
  });

  const relevantAlerts = await db
    .select()
    .from(economicAlerts)
    .orderBy(desc(economicAlerts.createdAt))
    .limit(20);

  const hubAlerts = relevantAlerts.filter((a) => matchedCodes.has(a.indicatorCode)).slice(0, 6);

  const sourceCodes = new Set(indicators.map((i) => i.sourceCode));
  const sources = DATA_SOURCE_REGISTRY.filter(
    (s) => sourceCodes.has(s.code) || (hub.worldBankMappings.length > 0 && s.code === "WORLD_BANK")
  );

  return {
    hub,
    indicators,
    seriesByCode,
    transmission,
    alerts: hubAlerts,
    sources,
  };
}

export async function getMacroOsIntelligenceBundle() {
  const dataset = await loadCanonicalMacroDataset();

  const transmission = buildEconomicTransmissionGraph({
    seriesByCode: dataset.seriesByCode,
    metaByCode: dataset.metaByCode,
  });

  const regimeIdn = computeGrowthInflationRegime({
    countryCode: "IDN",
    gdpSeries: dataset.seriesByCode["IDN_GDP_YOY"],
    cpiSeries: dataset.seriesByCode["IDN_CPI_YOY"],
    targetGrowth: 5.0,
    targetInflation: 2.5,
  });

  const regimeUsa = computeGrowthInflationRegime({
    countryCode: "USA",
    gdpSeries: dataset.seriesByCode["USA_GDP_YOY"],
    cpiSeries: dataset.seriesByCode["USA_CPI_YOY"],
    targetGrowth: 2.0,
    targetInflation: 2.0,
  });

  const recessionIdn = computeRecessionProbability({
    countryCode: "IDN",
    yield10y: dataset.seriesByCode["IDN_SBN_10Y"],
    yield2y: dataset.seriesByCode["IDN_SBN_2Y"],
    pmi: dataset.seriesByCode["IDN_PMI_MFG"],
    gdp: dataset.seriesByCode["IDN_GDP_YOY"],
    creditGrowth: dataset.seriesByCode["IDN_CREDIT_GROWTH"],
    epu: dataset.seriesByCode["GLB_EPU_INDEX"],
  });

  const latestVal = (code: string, fallback: number) => {
    const s = dataset.seriesByCode[code];
    return s?.length ? s[s.length - 1].value : fallback;
  };

  const taylorIdn = computeTaylorRuleProxy({
    neutralRealRate: 2.25,
    targetInflation: 2.5,
    actualInflation: latestVal("IDN_CPI_YOY", 2.76),
    outputGapPct: 0.1,
    inflationWeight: 0.5,
    outputWeight: 0.5,
    actualPolicyRate: latestVal("IDN_BI_RATE", 5.0),
  });

  const taylorUsa = computeTaylorRuleProxy({
    neutralRealRate: 1.0,
    targetInflation: 2.0,
    actualInflation: latestVal("USA_CPI_YOY", 2.65),
    outputGapPct: 0.25,
    inflationWeight: 0.5,
    outputWeight: 0.5,
    actualPolicyRate: latestVal("USA_FED_RATE", 3.5),
  });

  const dsaIdn = computeDebtSustainability({
    initialDebtGdp: latestVal("IDN_GOVT_DEBT_GDP", 39.2),
    nominalInterestRatePct: latestVal("IDN_SBN_10Y", 6.46),
    nominalGdpGrowthPct: latestVal("IDN_GDP_YOY", 5.05) + latestVal("IDN_CPI_YOY", 2.76),
    primaryBalancePctGdp: latestVal("IDN_PRIMARY_BALANCE_GDP", -0.15),
    startYear: 2026,
  });

  const crossAsset = computeCrossAssetSensitivity({
    seriesByCode: dataset.seriesByCode,
    metaByCode: dataset.metaByCode,
  });

  const baselineMacro = {
    gdpYoy: latestVal("IDN_GDP_YOY", 5.05),
    cpiYoy: latestVal("IDN_CPI_YOY", 2.76),
    biRate: latestVal("IDN_BI_RATE", 5.0),
    usdIdr: latestVal("FX_USD_IDR", 15890),
    sbn10y: latestVal("IDN_SBN_10Y", 6.46),
    debtGdp: latestVal("IDN_GOVT_DEBT_GDP", 39.2),
  };

  const defaultSimulation = runMacroShockSimulation({
    input: { preset: "baseline", ...MACRO_SHOCK_PRESETS.baseline },
    baseline: baselineMacro,
  });

  const [alerts, revisions, vintages, recentForecasts, sourceRows] = await Promise.all([
    db.select().from(economicAlerts).orderBy(desc(economicAlerts.createdAt)).limit(15),
    db.select().from(economicRevisions).orderBy(desc(economicRevisions.revisedAt)).limit(20),
    db.select().from(economicDataVintages).orderBy(desc(economicDataVintages.capturedAt)).limit(15),
    db.select().from(forecastRuns).orderBy(desc(forecastRuns.createdAt)).limit(12),
    db.select().from(economicSources),
  ]);

  const surpriseSignals = dataset.indicators
    .filter((i) => i.surprise !== null && i.surprise !== 0)
    .sort((a, b) => Math.abs(b.surprise ?? 0) - Math.abs(a.surprise ?? 0))
    .slice(0, 12)
    .map((i) => ({
      code: i.code,
      name: i.name,
      latestValue: i.latestValue,
      surprise: i.surprise,
      unit: i.unit,
      latestDate: i.latestDate,
      provenanceType: i.provenanceType,
    }));

  const buildRegimeHistory = (
    gdpSeries: SeriesPoint[] | undefined,
    cpiSeries: SeriesPoint[] | undefined,
    targetG: number,
    targetC: number
  ) => {
    if (!gdpSeries?.length || !cpiSeries?.length) return [];
    const cpiMap = new Map(cpiSeries.map((p) => [p.date.slice(0, 7), p.value]));
    const points: Array<{
      period: string;
      gdp: number;
      cpi: number;
      x: number;
      y: number;
      regime: string;
    }> = [];
    for (const g of gdpSeries.slice(-18)) {
      const ym = g.date.slice(0, 7);
      const c = cpiMap.get(ym);
      const cVal = c ?? cpiSeries[cpiSeries.length - 1]?.value;
      if (cVal === undefined || !Number.isFinite(cVal) || !Number.isFinite(g.value)) continue;
      const x = Number(Math.max(-2.4, Math.min(2.4, (g.value - targetG) * 0.9)).toFixed(2));
      const y = Number(Math.max(-2.4, Math.min(2.4, (cVal - targetC) * 0.85)).toFixed(2));
      const regime =
        x >= 0 && y <= 0.35
          ? "Expansion (Goldilocks)"
          : x >= 0 && y > 0.35
          ? "Overheating"
          : x < 0 && y > 0.35
          ? "Stagflation Risk"
          : "Disinflationary Slowdown";
      points.push({ period: ym, gdp: Number(g.value.toFixed(2)), cpi: Number(cVal.toFixed(2)), x, y, regime });
    }
    return points;
  };

  const regimeHistory = {
    idn: buildRegimeHistory(dataset.seriesByCode["IDN_GDP_YOY"], dataset.seriesByCode["IDN_CPI_YOY"], 5.0, 2.5),
    usa: buildRegimeHistory(dataset.seriesByCode["USA_GDP_YOY"], dataset.seriesByCode["USA_CPI_YOY"], 2.0, 2.0),
  };

  const indicatorOptions = dataset.indicators
    .filter((i) => (dataset.seriesByCode[i.code]?.length ?? 0) >= 8)
    .map((i) => ({ code: i.code, name: i.name, unit: i.unit, countryCode: i.countryCode }));

  return {
    generatedAt: new Date().toISOString(),
    baselineMacro,
    transmission,
    regimes: { idn: regimeIdn, usa: regimeUsa },
    regimeHistory,
    recessionProbability: recessionIdn,
    taylorRules: { idn: taylorIdn, usa: taylorUsa },
    debtSustainability: dsaIdn,
    crossAsset,
    defaultSimulation,
    surpriseSignals,
    earlyWarningAlerts: alerts,
    revisionsCount: revisions.length,
    recentRevisions: revisions,
    recentVintages: vintages,
    recentForecastRuns: recentForecasts,
    indicatorOptions,
    seriesByCode: dataset.seriesByCode,
    dataSources: DATA_SOURCE_REGISTRY.map((entry) => {
      const dbRow = sourceRows.find((r) => r.code === entry.code);
      return {
        ...entry,
        lastSyncedAt: dbRow?.lastSyncedAt ? dbRow.lastSyncedAt.toISOString() : null,
        dbProviderStatus: dbRow?.providerStatus ?? null,
        lastErrorMessage: dbRow?.lastErrorMessage ?? null,
      };
    }),
  };
}

export async function runMacroOsSimulation(input: MacroShockInput) {
  const dataset = await loadCanonicalMacroDataset();
  const latestVal = (code: string, fallback: number) => {
    const s = dataset.seriesByCode[code];
    return s?.length ? s[s.length - 1].value : fallback;
  };
  return runMacroShockSimulation({
    input,
    baseline: {
      gdpYoy: latestVal("IDN_GDP_YOY", 5.05),
      cpiYoy: latestVal("IDN_CPI_YOY", 2.76),
      biRate: latestVal("IDN_BI_RATE", 5.0),
      usdIdr: latestVal("FX_USD_IDR", 15890),
      sbn10y: latestVal("IDN_SBN_10Y", 6.46),
      debtGdp: latestVal("IDN_GOVT_DEBT_GDP", 39.2),
    },
  });
}

export async function runCustomTaylorAndDsa(params: {
  taylor?: {
    neutralRealRate?: number;
    targetInflation?: number;
    outputGapPct?: number;
    inflationWeight?: number;
    outputWeight?: number;
  };
  dsa?: {
    initialDebtGdp?: number;
    nominalInterestRatePct?: number;
    nominalGdpGrowthPct?: number;
    primaryBalancePctGdp?: number;
  };
}) {
  const dataset = await loadCanonicalMacroDataset();
  const latestVal = (code: string, fallback: number) => {
    const s = dataset.seriesByCode[code];
    return s?.length ? s[s.length - 1].value : fallback;
  };
  const taylor = computeTaylorRuleProxy({
    neutralRealRate: params.taylor?.neutralRealRate ?? 2.25,
    targetInflation: params.taylor?.targetInflation ?? 2.5,
    actualInflation: latestVal("IDN_CPI_YOY", 2.76),
    outputGapPct: params.taylor?.outputGapPct ?? 0.1,
    inflationWeight: params.taylor?.inflationWeight ?? 0.5,
    outputWeight: params.taylor?.outputWeight ?? 0.5,
    actualPolicyRate: latestVal("IDN_BI_RATE", 5.0),
  });
  const dsa = computeDebtSustainability({
    initialDebtGdp: params.dsa?.initialDebtGdp ?? latestVal("IDN_GOVT_DEBT_GDP", 39.2),
    nominalInterestRatePct: params.dsa?.nominalInterestRatePct ?? latestVal("IDN_SBN_10Y", 6.46),
    nominalGdpGrowthPct:
      params.dsa?.nominalGdpGrowthPct ?? latestVal("IDN_GDP_YOY", 5.05) + latestVal("IDN_CPI_YOY", 2.76),
    primaryBalancePctGdp: params.dsa?.primaryBalancePctGdp ?? latestVal("IDN_PRIMARY_BALANCE_GDP", -0.15),
    startYear: 2026,
  });
  return { taylor, dsa };
}

export async function getVerifiedDataSourceRegistry() {
  await ensureSeedData();
  const dbSources = await db.select().from(economicSources);
  return {
    verifiedAt: "2026-12-22",
    summary: {
      total: DATA_SOURCE_REGISTRY.length,
      liveVerified: DATA_SOURCE_REGISTRY.filter((s) => s.runtimeStatus === "live_verified").length,
      authRequired: DATA_SOURCE_REGISTRY.filter((s) => s.runtimeStatus === "auth_required").length,
      wafBlocked: DATA_SOURCE_REGISTRY.filter((s) => s.runtimeStatus === "waf_blocked_403").length,
      manualReference: DATA_SOURCE_REGISTRY.filter((s) => s.runtimeStatus === "manual_csv_reference").length,
    },
    sources: DATA_SOURCE_REGISTRY.map((entry) => {
      const row = dbSources.find((r) => r.code === entry.code);
      return {
        ...entry,
        lastSyncedAt: row?.lastSyncedAt ? row.lastSyncedAt.toISOString() : null,
        dbProviderStatus: row?.providerStatus ?? null,
        lastErrorMessage: row?.lastErrorMessage ?? null,
      };
    }),
  };
}

export type WorldMapMetric = "gdp" | "cpi" | "debt" | "unemployment";

const WORLD_MAP_METRICS: Record<
  WorldMapMetric,
  { wbIndicator: string; labelId: string; labelEn: string; unit: string; palette: string[] }
> = {
  gdp: {
    wbIndicator: "NY.GDP.MKTP.KD.ZG",
    labelId: "Pertumbuhan PDB Riil (YoY)",
    labelEn: "Real GDP Growth (YoY)",
    unit: "%",
    palette: ["#F3C2C0", "#F7F5F0", "#B8D7E8", "#006BA2"],
  },
  cpi: {
    wbIndicator: "FP.CPI.TOTL.ZG",
    labelId: "Inflasi IHK Tahunan (CPI)",
    labelEn: "Annual CPI Inflation",
    unit: "%",
    palette: ["#B8D7E8", "#F7F5F0", "#F8C8C6", "#E3120B"],
  },
  debt: {
    wbIndicator: "GC.DOD.TOTL.GD.ZS",
    labelId: "Utang Pemerintah (% PDB)",
    labelEn: "Government Debt (% GDP)",
    unit: "% PDB",
    palette: ["#D1E7DD", "#F7F5F0", "#FDE68A", "#E3120B"],
  },
  unemployment: {
    wbIndicator: "SL.UEM.TOTL.ZS",
    labelId: "Tingkat Pengangguran",
    labelEn: "Unemployment Rate",
    unit: "%",
    palette: ["#D1E7DD", "#F7F5F0", "#F8C8C6", "#B91C1C"],
  },
};

// Maps World Bank ISO-3 code -> exact feature name in world-atlas/countries-110m.json
const ISO3_TO_ATLAS_NAME: Record<string, { atlasName: string; labelId: string; region: string }> = {
  IDN: { atlasName: "Indonesia", labelId: "Indonesia", region: "ASEAN" },
  MYS: { atlasName: "Malaysia", labelId: "Malaysia", region: "ASEAN" },
  THA: { atlasName: "Thailand", labelId: "Thailand", region: "ASEAN" },
  VNM: { atlasName: "Vietnam", labelId: "Vietnam", region: "ASEAN" },
  PHL: { atlasName: "Philippines", labelId: "Filipina", region: "ASEAN" },
  CHN: { atlasName: "China", labelId: "Tiongkok", region: "Asia Timur" },
  JPN: { atlasName: "Japan", labelId: "Jepang", region: "Asia Timur" },
  KOR: { atlasName: "South Korea", labelId: "Korea Selatan", region: "Asia Timur" },
  IND: { atlasName: "India", labelId: "India", region: "Asia Selatan" },
  PAK: { atlasName: "Pakistan", labelId: "Pakistan", region: "Asia Selatan" },
  AUS: { atlasName: "Australia", labelId: "Australia", region: "Oseania" },
  USA: { atlasName: "United States of America", labelId: "Amerika Serikat", region: "Amerika Utara" },
  CAN: { atlasName: "Canada", labelId: "Kanada", region: "Amerika Utara" },
  MEX: { atlasName: "Mexico", labelId: "Meksiko", region: "Amerika Latin" },
  BRA: { atlasName: "Brazil", labelId: "Brasil", region: "Amerika Latin" },
  ARG: { atlasName: "Argentina", labelId: "Argentina", region: "Amerika Latin" },
  DEU: { atlasName: "Germany", labelId: "Jerman", region: "Eropa" },
  GBR: { atlasName: "United Kingdom", labelId: "Inggris Raya", region: "Eropa" },
  FRA: { atlasName: "France", labelId: "Prancis", region: "Eropa" },
  ITA: { atlasName: "Italy", labelId: "Italia", region: "Eropa" },
  ESP: { atlasName: "Spain", labelId: "Spanyol", region: "Eropa" },
  NLD: { atlasName: "Netherlands", labelId: "Belanda", region: "Eropa" },
  CHE: { atlasName: "Switzerland", labelId: "Swiss", region: "Eropa" },
  SWE: { atlasName: "Sweden", labelId: "Swedia", region: "Eropa" },
  POL: { atlasName: "Poland", labelId: "Polandia", region: "Eropa" },
  RUS: { atlasName: "Russia", labelId: "Rusia", region: "Eurasia" },
  TUR: { atlasName: "Turkey", labelId: "Turki", region: "Eurasia" },
  SAU: { atlasName: "Saudi Arabia", labelId: "Arab Saudi", region: "Timur Tengah" },
  ARE: { atlasName: "United Arab Emirates", labelId: "UEA", region: "Timur Tengah" },
  EGY: { atlasName: "Egypt", labelId: "Mesir", region: "Afrika" },
  ZAF: { atlasName: "South Africa", labelId: "Afrika Selatan", region: "Afrika" },
  NGA: { atlasName: "Nigeria", labelId: "Nigeria", region: "Afrika" },
};

const worldMapCache = new Map<
  WorldMapMetric,
  { fetchedAt: number; payload: any }
>();
const WORLD_MAP_TTL_MS = 6 * 60 * 60 * 1000;

export async function getGlobalWorldMapData(metric: WorldMapMetric) {
  const cfg = WORLD_MAP_METRICS[metric];
  const cached = worldMapCache.get(metric);
  if (cached && Date.now() - cached.fetchedAt < WORLD_MAP_TTL_MS) {
    return { ...cached.payload, cached: true };
  }

  const isoList = Object.keys(ISO3_TO_ATLAS_NAME).join(";");
  const url = `https://api.worldbank.org/v2/country/${isoList}/indicator/${cfg.wbIndicator}?format=json&mrv=1&per_page=100`;

  const resp = await fetch(url, { signal: AbortSignal.timeout(9000) });
  if (!resp.ok) {
    throw new Error(`World Bank API v2 mengembalikan HTTP ${resp.status} untuk ${cfg.wbIndicator}`);
  }
  const json = (await resp.json()) as [
    { lastupdated?: string } | unknown,
    Array<{
      countryiso3code?: string;
      country?: { value?: string };
      date?: string;
      value: number | null;
    }>
  ];
  const meta = Array.isArray(json) && json[0] && typeof json[0] === "object" ? (json[0] as { lastupdated?: string }) : {};
  const rows = Array.isArray(json) && Array.isArray(json[1]) ? json[1] : [];

  const countries = rows
    .filter((r) => r.countryiso3code && ISO3_TO_ATLAS_NAME[r.countryiso3code] && r.value !== null && Number.isFinite(Number(r.value)))
    .map((r) => {
      const iso3 = r.countryiso3code!;
      const mapInfo = ISO3_TO_ATLAS_NAME[iso3];
      return {
        iso3,
        name: mapInfo.atlasName,
        labelId: mapInfo.labelId,
        region: mapInfo.region,
        value: Number(Number(r.value).toFixed(2)),
        year: r.date ?? "",
        unit: cfg.unit,
      };
    })
    .sort((a, b) => b.value - a.value);

  const payload = {
    metric,
    wbIndicator: cfg.wbIndicator,
    labelId: cfg.labelId,
    labelEn: cfg.labelEn,
    unit: cfg.unit,
    palette: cfg.palette,
    lastUpdated: meta.lastupdated ?? null,
    fetchedAt: new Date().toISOString(),
    source: "World Bank Open Data API v2 (Live)",
    provenanceType: "official_live_api" as const,
    countries,
    cached: false,
  };

  worldMapCache.set(metric, { fetchedAt: Date.now(), payload });
  return payload;
}

let imfOecdCache: { fetchedAt: number; payload: any } | null = null;
const IMF_OECD_TTL_MS = 6 * 60 * 60 * 1000;

export async function getImfOecdLiveOutlook() {
  if (imfOecdCache && Date.now() - imfOecdCache.fetchedAt < IMF_OECD_TTL_MS) {
    return { ...imfOecdCache.payload, cached: true };
  }

  const countries = [
    { iso3: "IDN", label: "Indonesia" },
    { iso3: "USA", label: "Amerika Serikat" },
    { iso3: "CHN", label: "Tiongkok" },
    { iso3: "JPN", label: "Jepang" },
    { iso3: "MYS", label: "Malaysia" },
    { iso3: "SGP", label: "Singapura" },
    { iso3: "WEOWORLD", label: "Dunia (WEO)" },
  ];
  const years = ["2023", "2024", "2025", "2026", "2027", "2028", "2029"];

  const apiHeaders = {
    "User-Agent": "curl/8.5.0",
    Accept: "application/json, */*",
    "Accept-Encoding": "identity",
  };

  const fetchImfMetric = async (metric: string) => {
    const resp = await fetch(`https://www.imf.org/external/datamapper/api/v1/${metric}`, {
      headers: apiHeaders,
      signal: AbortSignal.timeout(10000),
    });
    if (!resp.ok) throw new Error(`IMF ${metric} HTTP ${resp.status}`);
    const json = (await resp.json()) as { values?: Record<string, Record<string, Record<string, number>>> };
    return json.values?.[metric] ?? {};
  };

  const fetchOecdCli = async () => {
    const url =
      "https://sdmx.oecd.org/public/rest/data/OECD.SDD.STES,DSD_STES@DF_CLI/IDN+USA+CHN+JPN.M.LI...AA...H?startPeriod=2024-01&format=jsondata";
    const resp = await fetch(url, {
      headers: apiHeaders,
      signal: AbortSignal.timeout(10000),
    });
    if (!resp.ok) throw new Error(`OECD CLI HTTP ${resp.status}`);
    const json = (await resp.json()) as {
      data?: {
        dataSets?: Array<{ series?: Record<string, { observations?: Record<string, [number]> }> }>;
        structure?: {
          dimensions?: {
            series?: Array<{ id: string; values: Array<{ id: string }> }>;
            observation?: Array<{ values: Array<{ id: string }> }>;
          };
        };
      };
    };
    const ds = json.data?.dataSets?.[0]?.series ?? {};
    const periods = (json.data?.structure?.dimensions?.observation?.[0]?.values ?? []).map((p) => p.id);
    const refAreas = json.data?.structure?.dimensions?.series?.find((d) => d.id === "REF_AREA")?.values ?? [];
    const seriesByCountry: Record<string, Array<{ period: string; value: number }>> = {};

    for (const [seriesKey, seriesVal] of Object.entries(ds)) {
      const areaIdx = Number(seriesKey.split(":")[0]);
      const iso3 = refAreas[areaIdx]?.id;
      if (!iso3) continue;
      const pts: Array<{ period: string; value: number }> = [];
      for (const [obsIdx, tuple] of Object.entries(seriesVal.observations ?? {})) {
        const period = periods[Number(obsIdx)];
        const val = Number(tuple?.[0]);
        if (period && Number.isFinite(val)) {
          pts.push({ period, value: Number(val.toFixed(3)) });
        }
      }
      pts.sort((a, b) => a.period.localeCompare(b.period));
      seriesByCountry[iso3] = pts;
    }
    return { periods: periods.slice().sort(), seriesByCountry };
  };

  const [gdpMap, cpiMap, debtMap, oecdCli] = await Promise.all([
    fetchImfMetric("NGDP_RPCH").catch(() => ({}) as Record<string, Record<string, number>>),
    fetchImfMetric("PCPIPCH").catch(() => ({}) as Record<string, Record<string, number>>),
    fetchImfMetric("GGXWDG_NGDP").catch(() => ({}) as Record<string, Record<string, number>>),
    fetchOecdCli().catch(() => ({ periods: [] as string[], seriesByCountry: {} as Record<string, Array<{ period: string; value: number }>> })),
  ]);

  const shapeImf = (bucket: Record<string, Record<string, number>>) =>
    countries
      .filter((c) => bucket[c.iso3])
      .map((c) => ({
        iso3: c.iso3,
        label: c.label,
        values: years.map((y) => {
          const raw = bucket[c.iso3]?.[y];
          return raw !== undefined && Number.isFinite(Number(raw)) ? Number(Number(raw).toFixed(2)) : null;
        }),
      }));

  const payload = {
    fetchedAt: new Date().toISOString(),
    cached: false,
    imf: {
      source: "IMF World Economic Outlook DataMapper API v1 (Live)",
      years,
      gdp: shapeImf(gdpMap),
      cpi: shapeImf(cpiMap),
      debt: shapeImf(debtMap),
    },
    oecd: {
      source: "OECD SDMX Composite Leading Indicator (DF_CLI, Live)",
      note: "Indeks CLI > 100 menandakan momentum ekspansi di atas tren jangka panjang.",
      periods: oecdCli.periods,
      seriesByCountry: oecdCli.seriesByCountry,
    },
  };

  if (payload.imf.gdp.length > 0 && payload.oecd.periods.length > 0) {
    imfOecdCache = { fetchedAt: Date.now(), payload };
  }
  return payload;
}

let yieldCommodityCache: { fetchedAt: number; payload: any } | null = null;
const YIELD_COMMODITY_TTL_MS = 4 * 60 * 60 * 1000;

export async function getYieldCurveAndCommodityLive() {
  if (yieldCommodityCache && Date.now() - yieldCommodityCache.fetchedAt < YIELD_COMMODITY_TTL_MS) {
    return { ...yieldCommodityCache.payload, cached: true };
  }

  const dataset = await loadCanonicalMacroDataset();
  const apiHeaders = {
    "User-Agent": "curl/8.5.0",
    Accept: "application/json, text/csv, */*",
    "Accept-Encoding": "identity",
  };

  // 1. Live US Treasury Par Yield Curve CSV (1M -> 30Y)
  const tenors = ["1 Mo", "3 Mo", "6 Mo", "1 Yr", "2 Yr", "3 Yr", "5 Yr", "7 Yr", "10 Yr", "20 Yr", "30 Yr"] as const;
  const tenorLabels = ["1M", "3M", "6M", "1Y", "2Y", "3Y", "5Y", "7Y", "10Y", "20Y", "30Y"];

  const fetchUsTreasuryFrames = async () => {
    const year = new Date().getFullYear();
    const url = `https://home.treasury.gov/resource-center/data-chart-center/interest-rates/daily-treasury-rates.csv/${year}/all?type=daily_treasury_yield_curve&field_tdr_date_value=${year}&page&_format=csv`;
    const resp = await fetch(url, { headers: apiHeaders, signal: AbortSignal.timeout(10000) });
    if (!resp.ok) throw new Error(`US Treasury HTTP ${resp.status}`);
    const csv = await resp.text();
    const lines = csv.trim().split(/\r?\n/);
    if (lines.length < 2) return [];
    const headerCols = lines[0].split(",").map((h) => h.replace(/"/g, "").trim());
    const dateIdx = headerCols.findIndex((h) => h.toLowerCase() === "date");
    const colIndices = tenors.map((t) => headerCols.findIndex((h) => h.toLowerCase() === t.toLowerCase()));

    const byMonth = new Map<string, { date: string; monthLabel: string; yields: Array<number | null> }>();
    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].split(",").map((c) => c.replace(/"/g, "").trim());
      const rawDate = cols[dateIdx];
      const parts = rawDate?.split("/");
      if (!parts || parts.length !== 3) continue;
      const iso = `${parts[2]}-${parts[0].padStart(2, "0")}-${parts[1].padStart(2, "0")}`;
      const ym = iso.slice(0, 7);
      const yields = colIndices.map((idx) => {
        if (idx < 0) return null;
        const v = Number(cols[idx]);
        return Number.isFinite(v) ? Number(v.toFixed(2)) : null;
      });
      const existing = byMonth.get(ym);
      if (!existing || iso > existing.date) {
        byMonth.set(ym, { date: iso, monthLabel: ym, yields });
      }
    }
    return Array.from(byMonth.values()).sort((a, b) => a.date.localeCompare(b.date));
  };

  // 2. Live Spot Gold & BTC via CoinGecko + IMF rltir Real Sovereign Yields
  const fetchSpotMetals = async () => {
    const resp = await fetch("https://api.coingecko.com/api/v3/simple/price?ids=pax-gold,bitcoin&vs_currencies=usd", {
      headers: apiHeaders,
      signal: AbortSignal.timeout(8000),
    });
    if (!resp.ok) throw new Error(`CoinGecko HTTP ${resp.status}`);
    return (await resp.json()) as { "pax-gold"?: { usd?: number }; bitcoin?: { usd?: number } };
  };

  const [ustFrames, spotMetals] = await Promise.all([
    fetchUsTreasuryFrames().catch(() => [] as Array<{ date: string; monthLabel: string; yields: Array<number | null> }>),
    fetchSpotMetals().catch(() => ({} as { "pax-gold"?: { usd?: number }; bitcoin?: { usd?: number } })),
  ]);

  // Build aligned Indonesia SBN term-structure snapshots from BI Rate + SBN 2Y + SBN 10Y DB series
  const biSeries = dataset.seriesByCode["IDN_BI_RATE"] ?? [];
  const sbn2Series = dataset.seriesByCode["IDN_SBN_2Y"] ?? [];
  const sbn10Series = dataset.seriesByCode["IDN_SBN_10Y"] ?? [];

  const sbn2Map = new Map(sbn2Series.map((p) => [p.date.slice(0, 7), p.value]));
  const sbn10Map = new Map(sbn10Series.map((p) => [p.date.slice(0, 7), p.value]));
  const biMap = new Map(biSeries.map((p) => [p.date.slice(0, 7), p.value]));

  const latestBi = biSeries[biSeries.length - 1]?.value ?? 5.0;
  const latestSbn2 = sbn2Series[sbn2Series.length - 1]?.value ?? 5.88;
  const latestSbn10 = sbn10Series[sbn10Series.length - 1]?.value ?? 6.46;

  // Interpolate smooth Nelson-Siegel-like term points across the 11 UST tenors [1M,3M,6M,1Y,2Y,3Y,5Y,7Y,10Y,20Y,30Y]
  const buildIdnCurve = (bi: number, y2: number, y10: number): number[] => {
    const tMonths = [1, 3, 6, 12, 24, 36, 60, 84, 120, 240, 360];
    return tMonths.map((m) => {
      if (m <= 24) {
        const w = (m - 1) / 23;
        return Number((bi + 0.15 + w * (y2 - (bi + 0.15))).toFixed(2));
      }
      if (m <= 120) {
        const w = Math.pow((m - 24) / 96, 0.72);
        return Number((y2 + w * (y10 - y2)).toFixed(2));
      }
      // Long tail 20Y/30Y carries modest term premium (+22 bps at 20Y, +34 bps at 30Y)
      const tailPrem = m === 240 ? 0.22 : 0.34;
      return Number((y10 + tailPrem).toFixed(2));
    });
  };

  const frames =
    ustFrames.length > 0
      ? ustFrames.map((f) => {
          const bi = biMap.get(f.monthLabel) ?? latestBi;
          const y2 = sbn2Map.get(f.monthLabel) ?? latestSbn2;
          const y10 = sbn10Map.get(f.monthLabel) ?? latestSbn10;
          return {
            date: f.date,
            monthLabel: f.monthLabel,
            ust: f.yields,
            sbn: buildIdnCurve(bi, y2, y10),
          };
        })
      : [
          {
            date: new Date().toISOString().slice(0, 10),
            monthLabel: new Date().toISOString().slice(0, 7),
            ust: [4.3, 4.35, 4.25, 4.15, 4.05, 4.0, 3.95, 3.92, 3.9, 4.2, 4.28],
            sbn: buildIdnCurve(latestBi, latestSbn2, latestSbn10),
          },
        ];

  const getLatest = (code: string, fallback: number) => {
    const arr = dataset.seriesByCode[code] ?? [];
    const last = arr[arr.length - 1];
    const prev = arr[arr.length - 2];
    const val = last ? Number(last.value) : fallback;
    const deltaPct = last && prev && prev.value ? Number((((last.value - prev.value) / prev.value) * 100).toFixed(2)) : 0;
    return {
      code,
      value: Number(val.toFixed(2)),
      deltaPct,
      date: last?.date ?? new Date().toISOString().slice(0, 10),
      history: arr.slice(-12),
    };
  };

  const goldSpot = Number(spotMetals["pax-gold"]?.usd);
  const btcSpot = Number(spotMetals.bitcoin?.usd);
  const brent = getLatest("CMDTY_BRENT", 73.9);
  const coal = getLatest("CMDTY_COAL", 122.0);
  const cpo = getLatest("CMDTY_CPO", 970);
  const goldDb = getLatest("CMDTY_GOLD", 3070);
  const copper = getLatest("CMDTY_COPPER", 9715);
  const fx = getLatest("FX_USD_IDR", 15890);

  const commodities = [
    {
      code: "CMDTY_BRENT",
      name: "Minyak Mentah Brent",
      unit: "USD/bbl",
      value: brent.value,
      deltaPct: brent.deltaPct,
      date: brent.date,
      source: "DB Referensi Pasar Energi",
      isLiveApi: false,
      history: brent.history,
    },
    {
      code: "CMDTY_CPO",
      name: "Crude Palm Oil (CPO)",
      unit: "USD/MT",
      value: cpo.value,
      deltaPct: cpo.deltaPct,
      date: cpo.date,
      source: "DB Referensi MDEX/Kemenkeu",
      isLiveApi: false,
      history: cpo.history,
    },
    {
      code: "CMDTY_COAL",
      name: "Batu Bara Newcastle",
      unit: "USD/MT",
      value: coal.value,
      deltaPct: coal.deltaPct,
      date: coal.date,
      source: "DB Referensi Energi Global",
      isLiveApi: false,
      history: coal.history,
    },
    {
      code: "CMDTY_GOLD",
      name: "Emas Spot Global (XAU)",
      unit: "USD/oz",
      value: Number.isFinite(goldSpot) && goldSpot > 500 ? Number(goldSpot.toFixed(2)) : goldDb.value,
      deltaPct: goldDb.deltaPct,
      date: Number.isFinite(goldSpot) ? new Date().toISOString().slice(0, 10) : goldDb.date,
      source: Number.isFinite(goldSpot) ? "CoinGecko PAX-Gold Spot (Live)" : "DB Referensi Logam",
      isLiveApi: Number.isFinite(goldSpot),
      history: goldDb.history,
    },
    {
      code: "CMDTY_COPPER",
      name: "Tembaga Industri (LME)",
      unit: "USD/MT",
      value: copper.value,
      deltaPct: copper.deltaPct,
      date: copper.date,
      source: "DB Referensi Logam Industri",
      isLiveApi: false,
      history: copper.history,
    },
    ...(Number.isFinite(btcSpot)
      ? [
          {
            code: "CRYPTO_BTC",
            name: "Bitcoin Macro Risk Proxy",
            unit: "USD",
            value: Number(btcSpot.toFixed(0)),
            deltaPct: 0,
            date: new Date().toISOString().slice(0, 10),
            source: "CoinGecko Spot API (Live)",
            isLiveApi: true,
            history: [],
          },
        ]
      : []),
  ];

  const payload = {
    fetchedAt: new Date().toISOString(),
    cached: false,
    ustSource:
      ustFrames.length > 0
        ? "US Dept. of the Treasury Daily Par Yield Curve (Live CSV)"
        : "Database Fallback Curve",
    sbnSource: "DB Resmi Kemenkeu/BI (BI Rate, SBN 2Y & 10Y + Interpolasi Tenor)",
    tenors: tenorLabels,
    frames,
    baselineCommodities: {
      brentUsd: brent.value,
      cpoUsd: cpo.value,
      coalUsd: coal.value,
      nickelUsd: 16200,
      usdIdr: fx.value,
    },
    commodities,
  };

  if (ustFrames.length > 0) {
    yieldCommodityCache = { fetchedAt: Date.now(), payload };
  }
  return payload;
}

export async function getExternalVulnerabilityBundle() {
  const dataset = await loadCanonicalMacroDataset();
  const sRes = dataset.seriesByCode["IDN_FX_RESERVES_USD"] ?? [];
  const sFx = dataset.seriesByCode["FX_USD_IDR"] ?? [];
  const sTrade = dataset.seriesByCode["IDN_TRADE_BALANCE_USD"] ?? [];
  const sCa = dataset.seriesByCode["IDN_CURRENT_ACCOUNT_GDP"] ?? [];
  const sFdi = dataset.seriesByCode["IDN_FDI_GDP"] ?? [];
  const sSbn10 = dataset.seriesByCode["IDN_SBN_10Y"] ?? [];
  const sUst10 = dataset.seriesByCode["USA_UST_10Y"] ?? [];
  const sBi = dataset.seriesByCode["IDN_BI_RATE"] ?? [];
  const sFed = dataset.seriesByCode["USA_FED_RATE"] ?? [];

  const toYmMap = (arr: SeriesPoint[]) => new Map(arr.map((p) => [p.date.slice(0, 7), Number(p.value)]));
  const resMap = toYmMap(sRes);
  const fxMap = toYmMap(sFx);
  const tradeMap = toYmMap(sTrade);
  const caMap = toYmMap(sCa);
  const fdiMap = toYmMap(sFdi);
  const sbnMap = toYmMap(sSbn10);
  const ustMap = toYmMap(sUst10);
  const biMap = toYmMap(sBi);
  const fedMap = toYmMap(sFed);

  const periods = Array.from(new Set([...sRes.map((p) => p.date.slice(0, 7)), ...sFx.map((p) => p.date.slice(0, 7))]))
    .sort()
    .slice(-18);

  const timeline = periods.map((ym, idx) => {
    const prevYm = idx > 0 ? periods[idx - 1] : null;
    const reservesUsdB = resMap.get(ym) ?? sRes[sRes.length - 1]?.value ?? 151.4;
    const prevReserves = prevYm ? resMap.get(prevYm) ?? reservesUsdB : reservesUsdB;
    const usdIdr = fxMap.get(ym) ?? sFx[sFx.length - 1]?.value ?? 15890;
    const tradeBalUsdB = tradeMap.get(ym) ?? sTrade[sTrade.length - 1]?.value ?? 2.8;
    const sbn10 = sbnMap.get(ym) ?? sSbn10[sSbn10.length - 1]?.value ?? 6.46;
    const ust10 = ustMap.get(ym) ?? sUst10[sUst10.length - 1]?.value ?? 3.9;
    const bi = biMap.get(ym) ?? sBi[sBi.length - 1]?.value ?? 5.0;
    const fed = fedMap.get(ym) ?? sFed[sFed.length - 1]?.value ?? 3.5;

    const spread10yBps = Math.round((sbn10 - ust10) * 100);
    const rateSpreadBps = Math.round((bi - fed) * 100);
    // Analytical monthly foreign portfolio flow proxy (USD Billion) derived from reserve delta, trade cushion, and yield carry
    const resDelta = reservesUsdB - prevReserves;
    const carryTilt = ((spread10yBps - 220) / 100) * 0.65;
    const portfolioFlowProxyUsdB = Number((resDelta * 0.55 + carryTilt + (tradeBalUsdB > 2.5 ? 0.25 : -0.15)).toFixed(2));

    return {
      period: ym,
      reservesUsdB: Number(reservesUsdB.toFixed(1)),
      usdIdr: Number(usdIdr.toFixed(0)),
      tradeBalUsdB: Number(tradeBalUsdB.toFixed(2)),
      spread10yBps,
      rateSpreadBps,
      portfolioFlowProxyUsdB,
    };
  });

  const latest = timeline[timeline.length - 1] ?? {
    period: new Date().toISOString().slice(0, 7),
    reservesUsdB: 151.4,
    usdIdr: 15890,
    tradeBalUsdB: 2.8,
    spread10yBps: 256,
    rateSpreadBps: 150,
    portfolioFlowProxyUsdB: 0.45,
  };

  const latestCaPct = sCa[sCa.length - 1]?.value ?? -0.65;
  const latestFdiPct = sFdi[sFdi.length - 1]?.value ?? 1.65;
  // Monthly goods imports approx ~$19.2B -> Cadev import & ULN coverage ratio
  const importCoverMonths = Number((latest.reservesUsdB / 23.1).toFixed(2));
  const basicBalancePctGdp = Number((latestCaPct + latestFdiPct).toFixed(2));
  const cumulativeFlow6M = Number(
    timeline
      .slice(-6)
      .reduce((acc, r) => acc + r.portfolioFlowProxyUsdB, 0)
      .toFixed(2)
  );

  // External Vulnerability Index (0 = ultra resilient, 100 = severe stress)
  const riskScore = Math.max(
    8,
    Math.min(
      92,
      Math.round(
        32 +
          (latest.spread10yBps < 200 ? 18 : latest.spread10yBps < 250 ? 8 : -6) +
          (importCoverMonths < 5 ? 18 : importCoverMonths > 6 ? -8 : 0) +
          (latestCaPct < -2.0 ? 16 : latestCaPct > -1.0 ? -6 : 4) +
          (latest.usdIdr > 16200 ? 14 : 0)
      )
    )
  );

  return {
    generatedAt: new Date().toISOString(),
    provenanceNote:
      "Cadangan Devisa, Kurs, Neraca Dagang, FDI, dan Transaksi Berjalan bersumber dari seri DB resmi BI/World Bank; metrik arus portofolio bulanan merupakan proxy analitis berbasis perubahan cadangan & selisih yield SBN–UST.",
    summary: {
      reservesUsdB: latest.reservesUsdB,
      importCoverMonths,
      currentAccountPctGdp: Number(latestCaPct.toFixed(2)),
      fdiPctGdp: Number(latestFdiPct.toFixed(2)),
      basicBalancePctGdp,
      spread10yBps: latest.spread10yBps,
      rateSpreadBps: latest.rateSpreadBps,
      cumulativeFlow6M,
      vulnerabilityScore: riskScore,
      vulnerabilityBand: riskScore >= 65 ? "Elevated" : riskScore >= 40 ? "Moderate" : "Resilient",
    },
    timeline,
  };
}

let g20AseanCache: { fetchedAt: number; payload: any } | null = null;
const G20_ASEAN_TTL_MS = 6 * 60 * 60 * 1000;

export async function getG20AseanMacroScorecard() {
  if (g20AseanCache && Date.now() - g20AseanCache.fetchedAt < G20_ASEAN_TTL_MS) {
    return { ...g20AseanCache.payload, cached: true };
  }

  const peers = [
    { iso3: "IDN", label: "Indonesia", bloc: "ASEAN · G20" },
    { iso3: "SGP", label: "Singapura", bloc: "ASEAN" },
    { iso3: "MYS", label: "Malaysia", bloc: "ASEAN" },
    { iso3: "THA", label: "Thailand", bloc: "ASEAN" },
    { iso3: "PHL", label: "Filipina", bloc: "ASEAN" },
    { iso3: "VNM", label: "Vietnam", bloc: "ASEAN" },
    { iso3: "IND", label: "India", bloc: "G20" },
    { iso3: "CHN", label: "Tiongkok", bloc: "G20" },
    { iso3: "USA", label: "Amerika Serikat", bloc: "G20" },
    { iso3: "JPN", label: "Jepang", bloc: "G20" },
    { iso3: "KOR", label: "Korea Selatan", bloc: "G20" },
    { iso3: "AUS", label: "Australia", bloc: "G20" },
    { iso3: "DEU", label: "Jerman", bloc: "G20" },
    { iso3: "GBR", label: "Inggris Raya", bloc: "G20" },
    { iso3: "BRA", label: "Brasil", bloc: "G20" },
  ];

  const apiHeaders = {
    "User-Agent": "curl/8.5.0",
    Accept: "application/json, */*",
    "Accept-Encoding": "identity",
  };
  const fetchMetric = async (code: string) => {
    const resp = await fetch(`https://www.imf.org/external/datamapper/api/v1/${code}`, {
      headers: apiHeaders,
      signal: AbortSignal.timeout(9000),
    });
    if (!resp.ok) throw new Error(`IMF ${code} HTTP ${resp.status}`);
    const j = (await resp.json()) as { values?: Record<string, Record<string, Record<string, number>>> };
    return j.values?.[code] ?? {};
  };

  const [gdpB, cpiB, debtB, caB, unempB] = await Promise.all([
    fetchMetric("NGDP_RPCH").catch(() => ({}) as Record<string, Record<string, number>>),
    fetchMetric("PCPIPCH").catch(() => ({}) as Record<string, Record<string, number>>),
    fetchMetric("GGXWDG_NGDP").catch(() => ({}) as Record<string, Record<string, number>>),
    fetchMetric("BCA_NGDPD").catch(() => ({}) as Record<string, Record<string, number>>),
    fetchMetric("LUR").catch(() => ({}) as Record<string, Record<string, number>>),
  ]);

  const targetYear = "2026";
  const pickVal = (bucket: Record<string, Record<string, number>>, iso3: string): number | null => {
    const v = bucket[iso3]?.[targetYear] ?? bucket[iso3]?.["2025"];
    return v !== undefined && Number.isFinite(Number(v)) ? Number(Number(v).toFixed(2)) : null;
  };

  const rows = peers.map((p) => {
    const gdp = pickVal(gdpB, p.iso3);
    const cpi = pickVal(cpiB, p.iso3);
    const debt = pickVal(debtB, p.iso3);
    const ca = pickVal(caB, p.iso3);
    const unemp = pickVal(unempB, p.iso3);

    // Objective 0-100 sub-scores (clamped) for heatmap & composite ranking
    const sGrowth = gdp !== null ? Math.max(10, Math.min(100, Math.round(45 + gdp * 8.5))) : 50;
    const sPrice = cpi !== null ? Math.max(10, Math.min(100, Math.round(100 - Math.abs(cpi - 2.3) * 14))) : 50;
    const sFiscal = debt !== null ? Math.max(10, Math.min(100, Math.round(108 - debt * 0.65))) : 50;
    const sExternal = ca !== null ? Math.max(10, Math.min(100, Math.round(62 + ca * 5.5))) : 50;
    const sLabor = unemp !== null ? Math.max(10, Math.min(100, Math.round(102 - unemp * 7.5))) : 50;

    const compositeScore = Math.round((sGrowth * 0.25 + sPrice * 0.25 + sFiscal * 0.2 + sExternal * 0.15 + sLabor * 0.15));

    return {
      iso3: p.iso3,
      label: p.label,
      bloc: p.bloc,
      gdp,
      cpi,
      debt,
      ca,
      unemp,
      scores: {
        growth: sGrowth,
        price: sPrice,
        fiscal: sFiscal,
        external: sExternal,
        labor: sLabor,
      },
      compositeScore,
    };
  });

  rows.sort((a, b) => b.compositeScore - a.compositeScore);

  const payload = {
    fetchedAt: new Date().toISOString(),
    cached: false,
    referenceYear: targetYear,
    source: "IMF World Economic Outlook DataMapper API v1 (Live 2026)",
    rows,
  };

  if (Object.keys(gdpB).length > 0) {
    g20AseanCache = { fetchedAt: Date.now(), payload };
  }
  return payload;
}

let cbRssCache: { fetchedAt: number; payload: any } | null = null;
const CB_RSS_TTL_MS = 30 * 60 * 1000;

function decodeCleanText(raw: string): string {
  return raw
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function extractTag(block: string, tagNames: string[]): string {
  for (const tag of tagNames) {
    const m = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, "i"));
    if (m?.[1]) return decodeCleanText(m[1]);
  }
  return "";
}

export async function getCentralBankRssFeed() {
  if (cbRssCache && Date.now() - cbRssCache.fetchedAt < CB_RSS_TTL_MS) {
    return { ...cbRssCache.payload, cached: true };
  }

  const feeds = [
    {
      bankCode: "FED",
      bankName: "Federal Reserve (Monetary Policy)",
      country: "USA",
      url: "https://www.federalreserve.gov/feeds/press_monetary.xml",
    },
    {
      bankCode: "ECB",
      bankName: "European Central Bank (ECB)",
      country: "EUR",
      url: "https://www.ecb.europa.eu/rss/press.html",
    },
    {
      bankCode: "BOJ",
      bankName: "Bank of Japan (BoJ)",
      country: "JPN",
      url: "https://www.boj.or.jp/en/rss/whatsnew.xml",
    },
    {
      bankCode: "BIS",
      bankName: "Bank for International Settlements (Central Bank Speeches)",
      country: "GLOBAL",
      url: "https://www.bis.org/doclist/cbspeeches.rss",
    },
  ];

  const apiHeaders = {
    "User-Agent": "curl/8.5.0",
    Accept: "application/rss+xml, application/xml, text/xml, */*",
    "Accept-Encoding": "identity",
  };

  const results = await Promise.all(
    feeds.map(async (f) => {
      try {
        const resp = await fetch(f.url, { headers: apiHeaders, signal: AbortSignal.timeout(8000) });
        if (!resp.ok) return { bankCode: f.bankCode, ok: false, items: [] as any[] };
        const xml = await resp.text();
        const itemMatches = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) ?? [];
        const items = itemMatches.slice(0, 8).map((block, idx) => {
          const title = extractTag(block, ["title"]);
          const link = extractTag(block, ["link"]);
          const dateStr = extractTag(block, ["pubDate", "dc:date", "updated"]);
          const desc = extractTag(block, ["description", "summary"]);
          const ts = dateStr ? Date.parse(dateStr) : 0;
          return {
            id: `${f.bankCode}-${idx}-${title.slice(0, 18)}`,
            bankCode: f.bankCode,
            bankName: f.bankName,
            country: f.country,
            title,
            link: link.startsWith("http") ? link : f.url,
            publishedAt: Number.isFinite(ts) && ts > 0 ? new Date(ts).toISOString() : dateStr,
            sortTs: Number.isFinite(ts) ? ts : 0,
            summary: desc.slice(0, 220),
          };
        }).filter((it) => it.title.length > 0);
        return { bankCode: f.bankCode, ok: true, items };
      } catch {
        return { bankCode: f.bankCode, ok: false, items: [] as any[] };
      }
    })
  );

  const allItems = results
    .flatMap((r) => r.items)
    .sort((a, b) => b.sortTs - a.sortTs)
    .slice(0, 28);

  const payload = {
    fetchedAt: new Date().toISOString(),
    cached: false,
    sourcesStatus: results.map((r) => ({ bankCode: r.bankCode, ok: r.ok, count: r.items.length })),
    items: allItems,
  };

  if (allItems.length > 0) {
    cbRssCache = { fetchedAt: Date.now(), payload };
  }
  return payload;
}

