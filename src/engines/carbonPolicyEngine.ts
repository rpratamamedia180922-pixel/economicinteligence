export type CarbonInstrument = "tax" | "cap" | "subsidy" | "hybrid";
export type RevenueRecyclingMode = "dividend" | "green_rd" | "general";
export type CarbonPolicyStatus =
  | "Optimal"
  | "Kurang Ketat"
  | "Terlalu Tinggi"
  | "Tanpa Kebijakan";

export interface CarbonCountryProfile {
  id: string;
  country: string;
  shortLabel: string;
  code: string;
  periodLabel: string;
  /** Baseline annual CO2 emissions in MtCO2 */
  baselineEmissionsMt: number;
  /** Baseline clean energy share (% of total energy) */
  cleanEnergySharePct: number;
  /** Coal intensity in power generation (%) */
  coalIntensityPct: number;
  /** Base private clearing price ($/tCO2 equivalent rent) */
  basePrivatePriceUsd: number;
  defaultSccUsd: number;
  defaultCarbonPriceUsd: number;
  defaultCoveragePct: number;
  defaultInstrument: CarbonInstrument;
  defaultRecycling: RevenueRecyclingMode;
  noteId: string;
}

export interface CarbonPolicyParams {
  instrument: CarbonInstrument;
  recyclingMode: RevenueRecyclingMode;
  /** Carbon tax or permit price ($/tCO2, 0..160) */
  carbonPriceUsdPerTon: number;
  /** Social Cost of Carbon / marginal external damage ($/tCO2, 20..200) */
  socialCostUsdPerTon: number;
  /** Clean technology subsidy equivalent ($/tCO2, 0..80) */
  subsidyUsdPerTonEq: number;
  /** Cap-and-Trade quota reduction target (% below baseline, 5..75) */
  capReductionPct: number;
  /** Share of national emissions covered by the policy (25..100 %) */
  coverageSharePct: number;
  /** Clean energy learning-by-doing cost decline (% / year, 0.5..5.0) */
  techLearningRatePct: number;
}

export interface CarbonPresetDef {
  id: string;
  label: string;
  description: string;
  params: Partial<CarbonPolicyParams>;
}

export interface CarbonTimelinePoint {
  year: number;
  baselineEmissionsMt: number;
  policyEmissionsMt: number;
  cleanEnergySharePct: number;
  effectiveCarbonPriceUsd: number;
  annualRevenueBillionUsd: number;
}

export interface CarbonSimulationOutcome {
  qMarketMt: number;
  pMarketUsd: number;
  qOptimalMt: number;
  pOptimalUsd: number;
  qPolicyMt: number;
  pPolicyUsd: number;
  effectivePriceUsd: number;
  emissionReductionPct: number;
  dwlMarketBillionUsd: number;
  dwlResidualBillionUsd: number;
  netWelfareGainBillionUsd: number;
  revenueBillionUsd: number;
  subsidyCostBillionUsd: number;
  fiscalNetBillionUsd: number;
  bottom40NetLabel: string;
  cleanShare2045Pct: number;
  policyStatusLabel: CarbonPolicyStatus;
  demandCurve: Array<[number, number]>;
  mpcCurve: Array<[number, number]>;
  mscCurve: Array<[number, number]>;
  policySupplyCurve: Array<[number, number]>;
  timeline2045: CarbonTimelinePoint[];
  narrativeId: string;
}

export interface CarbonTaxSweepPoint {
  taxUsd: number;
  emissionReductionPct: number;
  netWelfareGainBillionUsd: number;
  dwlResidualBillionUsd: number;
  revenueBillionUsd: number;
}

export interface SccSweepPoint {
  sccUsd: number;
  dwlMarketBillionUsd: number;
  optimalReductionPct: number;
  optimalTaxUsd: number;
}

export interface CarbonHistoricalCase {
  id: string;
  profileId: string;
  jurisdiction: string;
  period: string;
  instrumentLabel: string;
  statusLabel: string;
  keyLessonId: string;
  histPriceUsd: number;
  histCoveragePct: number;
  histCleanSharePct: number;
  suggestedParams: CarbonPolicyParams;
}

export interface SavedCarbonScenario {
  id: string;
  name: string;
  createdAt: string;
  profileId: string;
  countryLabel: string;
  instrumentLabel: string;
  effectivePriceUsd: number;
  emissionReductionPct: number;
  netWelfareGainBillionUsd: number;
  cleanShare2045Pct: number;
  policyStatusLabel: CarbonPolicyStatus;
  params: CarbonPolicyParams;
}

const STORAGE_CARBON_KEY = "ei_carbon_scenarios_v1";
const MAX_SAVED_SCENARIOS = 6;
const START_YEAR = 2025;
const END_YEAR = 2045;

export const INSTRUMENT_LABELS: Record<CarbonInstrument, string> = {
  tax: "Pajak Pigouvian",
  cap: "Cap-and-Trade",
  subsidy: "Subsidi Bersih",
  hybrid: "Hibrida",
};

export const RECYCLING_LABELS: Record<RevenueRecyclingMode, string> = {
  dividend: "Dividen Tunai Merata",
  green_rd: "R&D Energi Bersih",
  general: "Kas Umum / Pangkas Pajak",
};

function round1(n: number): number {
  return Math.round((n + Number.EPSILON) * 10) / 10;
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function deriveLinearModel(profile: CarbonCountryProfile) {
  const qM = profile.baselineEmissionsMt;
  const pM = profile.basePrivatePriceUsd;
  // Total slope (b + d) chosen so $100/tCO2 reduces ~50% emissions at full coverage
  const b = 110 / qM;
  const d = 90 / qM;
  const a = pM + b * qM;
  const c = pM - d * qM;
  return { qM, pM, a, b, c, d, slopeSum: b + d };
}

export function classifyCarbonPolicy(
  effectivePriceUsd: number,
  sccUsd: number
): CarbonPolicyStatus {
  if (effectivePriceUsd < 2) return "Tanpa Kebijakan";
  const ratio = effectivePriceUsd / Math.max(1, sccUsd);
  if (ratio >= 0.85 && ratio <= 1.15) return "Optimal";
  if (ratio < 0.85) return "Kurang Ketat";
  return "Terlalu Tinggi";
}

/**
 * Exact Pigouvian externality equilibrium (MPC vs MSC vs Demand) +
 * 20-year decarbonization pathway (2025–2045) with learning-by-doing
 * and revenue recycling (Carbon Dividend, Green R&D, General Budget).
 */
export function runCarbonPolicySimulation(
  profile: CarbonCountryProfile,
  rawParams: CarbonPolicyParams
): CarbonSimulationOutcome {
  const tax = clamp(rawParams.carbonPriceUsdPerTon, 0, 160);
  const scc = clamp(rawParams.socialCostUsdPerTon, 20, 200);
  const subsidy = clamp(rawParams.subsidyUsdPerTonEq, 0, 80);
  const capCut = clamp(rawParams.capReductionPct, 5, 75) / 100;
  const coverage = clamp(rawParams.coverageSharePct, 25, 100) / 100;
  const learnRate = clamp(rawParams.techLearningRatePct, 0.5, 5.0) / 100;

  const { qM, pM, a, b, c, d, slopeSum } = deriveLinearModel(profile);

  // Socially optimal equilibrium Q* where P_d(Q) = MPC(Q) + SCC
  const qOpt = Math.max(qM * 0.08, (a - c - scc) / slopeSum);
  const pOpt = a - b * qOpt;

  // Determine policy effective carbon wedge ($/tCO2) across economy
  let effectiveWedge = 0;
  let taxedWedge = 0;
  let subsidyWedge = 0;

  if (rawParams.instrument === "tax") {
    taxedWedge = tax * coverage;
    effectiveWedge = taxedWedge;
  } else if (rawParams.instrument === "cap") {
    const impliedPermitPrice = Math.max(0, slopeSum * qM * capCut);
    taxedWedge = impliedPermitPrice * coverage;
    effectiveWedge = taxedWedge;
  } else if (rawParams.instrument === "subsidy") {
    // Subsidies avoid punitive energy prices but have slightly lower direct deterrence per $
    subsidyWedge = subsidy * 0.85 * coverage;
    effectiveWedge = subsidyWedge;
  } else {
    // Hybrid: carbon tax + clean tech subsidy
    taxedWedge = tax * coverage;
    subsidyWedge = subsidy * 0.72 * coverage;
    effectiveWedge = taxedWedge + subsidyWedge;
  }

  const qPol = Math.max(qM * 0.08, (a - c - effectiveWedge) / slopeSum);
  const pPol = a - b * qPol;

  const emissionReductionPct = clamp(((qM - qPol) / qM) * 100, 0, 92);

  // Exact DWL triangles in Billion USD (Mt * $/t = Million USD -> / 1000 = Billion USD)
  const dwlMarketB = (0.5 * slopeSum * Math.pow(qM - qOpt, 2)) / 1000;
  const dwlResidualB = (0.5 * slopeSum * Math.pow(qPol - qOpt, 2)) / 1000;
  const netWelfareGainB = dwlMarketB - dwlResidualB;

  // Annual tax/permit revenue & subsidy fiscal cost (Billion USD)
  const revenueB = (taxedWedge * qPol) / 1000;
  const abatedBySubMt = Math.max(0, qM - qPol) * (subsidyWedge / Math.max(1e-6, effectiveWedge));
  const subsidyCostB =
    rawParams.instrument === "subsidy" || rawParams.instrument === "hybrid"
      ? (subsidy * abatedBySubMt * 0.9) / 1000
      : 0;
  const fiscalNetB = revenueB - subsidyCostB;

  // Distributional incidence of recycling mode on bottom 40% households
  let bottom40NetLabel = "Netral";
  if (revenueB < 0.2 && subsidyCostB > 0) {
    bottom40NetLabel = "Tergantung Sumber APBN";
  } else if (revenueB < 0.2) {
    bottom40NetLabel = "Netral (Tanpa Pajak)";
  } else if (rawParams.recyclingMode === "dividend") {
    bottom40NetLabel = "Progresif (+Netto D1–D4)";
  } else if (rawParams.recyclingMode === "green_rd") {
    bottom40NetLabel = "Menengah (Manfaat Transisi)";
  } else {
    bottom40NetLabel = "Potensi Regresif";
  }

  // Curves for Equilibrium Diagram (21 evenly spaced points from 0 to 1.08 * qM)
  const maxPlotQ = qM * 1.08;
  const steps = 20;
  const demandCurve: Array<[number, number]> = [];
  const mpcCurve: Array<[number, number]> = [];
  const mscCurve: Array<[number, number]> = [];
  const policySupplyCurve: Array<[number, number]> = [];

  for (let i = 0; i <= steps; i++) {
    const q = (maxPlotQ * i) / steps;
    demandCurve.push([round1(q), round1(a - b * q)]);
    mpcCurve.push([round1(q), round1(c + d * q)]);
    mscCurve.push([round1(q), round1(c + d * q + scc)]);
    policySupplyCurve.push([round1(q), round1(c + d * q + effectiveWedge)]);
  }

  // 20-year decarbonization pathway (2025–2045)
  const timeline2045: CarbonTimelinePoint[] = [];
  let cleanShare = profile.cleanEnergySharePct;
  const rdBoost =
    rawParams.recyclingMode === "green_rd" && revenueB > 0
      ? Math.min(2.2, 0.75 + (revenueB / Math.max(1, qM * 0.04)) * 0.45)
      : 0;
  const subBoost = subsidyWedge * 0.032;

  for (let i = 0; i <= END_YEAR - START_YEAR; i++) {
    const year = START_YEAR + i;
    // Baseline emissions drift slowly upward with GDP growth unless mitigated
    const baseEm = qM * Math.pow(1.012, i);
    const priceRamp = Math.min(1, 0.35 + i * 0.13);
    const dynPrice = effectiveWedge * (1 + i * 0.015) * priceRamp;
    const annualLearn = (learnRate * 100 + rdBoost + subBoost) * (0.65 + (dynPrice / 120) * 0.7);
    if (i > 0) {
      // Logistic saturation toward 94% clean share
      const room = Math.max(0, 94 - cleanShare) / 94;
      cleanShare = clamp(cleanShare + annualLearn * room * 1.45, 5, 94);
    }

    const cleanRatio = (cleanShare - profile.cleanEnergySharePct) / 100;
    const priceCut = (dynPrice / Math.max(40, slopeSum * qM)) * 0.92;
    const polEm = Math.max(qM * 0.08, baseEm * (1 - priceCut) * (1 - cleanRatio * 0.88));
    const annRevB = (taxedWedge * priceRamp * polEm) / 1000;

    timeline2045.push({
      year,
      baselineEmissionsMt: round1(baseEm),
      policyEmissionsMt: round1(polEm),
      cleanEnergySharePct: round1(cleanShare),
      effectiveCarbonPriceUsd: round1(dynPrice),
      annualRevenueBillionUsd: round2(annRevB),
    });
  }

  const lastPoint = timeline2045[timeline2045.length - 1];
  const policyStatusLabel = classifyCarbonPolicy(effectiveWedge, scc);

  const narrativeId = `Dengan instrumen ${
    INSTRUMENT_LABELS[rawParams.instrument]
  } pada harga karbon efektif $${effectiveWedge.toFixed(
    1
  )}/tCO₂ (dibanding SCC $${scc}/tCO₂), emisi tahunan turun ${emissionReductionPct.toFixed(
    1
  )}% dari ${qM.toFixed(0)} ke ${qPol.toFixed(
    0
  )} MtCO₂. Perubahan kesejahteraan sosial bersih tercatat ${
    netWelfareGainB >= 0 ? "+" : ""
  }$${netWelfareGainB.toFixed(2)} miliar/tahun, dengan bauran energi bersih 2045 mencapai ${lastPoint.cleanEnergySharePct.toFixed(
    1
  )}% (${RECYCLING_LABELS[rawParams.recyclingMode]}).`;

  return {
    qMarketMt: round1(qM),
    pMarketUsd: round1(pM),
    qOptimalMt: round1(qOpt),
    pOptimalUsd: round1(pOpt),
    qPolicyMt: round1(qPol),
    pPolicyUsd: round1(pPol),
    effectivePriceUsd: round1(effectiveWedge),
    emissionReductionPct: round1(emissionReductionPct),
    dwlMarketBillionUsd: round2(dwlMarketB),
    dwlResidualBillionUsd: round2(dwlResidualB),
    netWelfareGainBillionUsd: round2(netWelfareGainB),
    revenueBillionUsd: round2(revenueB),
    subsidyCostBillionUsd: round2(subsidyCostB),
    fiscalNetBillionUsd: round2(fiscalNetB),
    bottom40NetLabel,
    cleanShare2045Pct: lastPoint.cleanEnergySharePct,
    policyStatusLabel,
    demandCurve,
    mpcCurve,
    mscCurve,
    policySupplyCurve,
    timeline2045,
    narrativeId,
  };
}

export function buildCarbonTaxSweep(
  profile: CarbonCountryProfile,
  baseParams: CarbonPolicyParams
): CarbonTaxSweepPoint[] {
  const prices = [0, 20, 40, 60, 80, 100, 120, 140, 160];
  return prices.map((price) => {
    const out = runCarbonPolicySimulation(profile, {
      ...baseParams,
      instrument: "tax",
      carbonPriceUsdPerTon: price,
      coverageSharePct: 100,
    });
    return {
      taxUsd: price,
      emissionReductionPct: out.emissionReductionPct,
      netWelfareGainBillionUsd: out.netWelfareGainBillionUsd,
      dwlResidualBillionUsd: out.dwlResidualBillionUsd,
      revenueBillionUsd: out.revenueBillionUsd,
    };
  });
}

export function buildSccSweep(
  profile: CarbonCountryProfile,
  baseParams: CarbonPolicyParams
): SccSweepPoint[] {
  const sccs = [20, 40, 60, 80, 100, 120, 140, 160, 180, 200];
  return sccs.map((scc) => {
    const out = runCarbonPolicySimulation(profile, {
      ...baseParams,
      instrument: "tax",
      socialCostUsdPerTon: scc,
      carbonPriceUsdPerTon: Math.min(160, scc),
      coverageSharePct: 100,
    });
    return {
      sccUsd: scc,
      dwlMarketBillionUsd: out.dwlMarketBillionUsd,
      optimalReductionPct: out.emissionReductionPct,
      optimalTaxUsd: scc,
    };
  });
}

export const CARBON_COUNTRY_PROFILES: CarbonCountryProfile[] = [
  {
    id: "idn_coal_nze",
    country: "Indonesia (Transisi PLTU & NZE 2060)",
    shortLabel: "Indonesia",
    code: "IDN",
    periodLabel: "2025–2045 · Pajak Karbon Bertahap",
    baselineEmissionsMt: 620,
    cleanEnergySharePct: 14,
    coalIntensityPct: 62,
    basePrivatePriceUsd: 46,
    defaultSccUsd: 80,
    defaultCarbonPriceUsd: 25,
    defaultCoveragePct: 60,
    defaultInstrument: "hybrid",
    defaultRecycling: "dividend",
    noteId: "Ketergantungan tinggi pada batu bara membuat skema hibrida (pajak karbon bertahap + pensiun dini PLTU/subsidi EBT + bantuan tunai) penting untuk menekan dampak biaya listrik rumah tangga.",
  },
  {
    id: "eu_ets_cbam",
    country: "Uni Eropa (EU ETS & CBAM)",
    shortLabel: "Uni Eropa",
    code: "EUR",
    periodLabel: "2005–2045 · Cap-and-Trade Terluas",
    baselineEmissionsMt: 2550,
    cleanEnergySharePct: 38,
    coalIntensityPct: 14,
    basePrivatePriceUsd: 62,
    defaultSccUsd: 95,
    defaultCarbonPriceUsd: 78,
    defaultCoveragePct: 75,
    defaultInstrument: "cap",
    defaultRecycling: "green_rd",
    noteId: "Sistem kuota emisi tertua di dunia kini dilengkapi mekanisme penyesuaian batas karbon (CBAM) guna mencegah kebocoran emisi lintas negara.",
  },
  {
    id: "sweden_tax",
    country: "Swedia (Pajak Karbon Tertinggi)",
    shortLabel: "Swedia",
    code: "SWE",
    periodLabel: "1991–2045 · Acuan Pigouvian",
    baselineEmissionsMt: 48,
    cleanEnergySharePct: 66,
    coalIntensityPct: 2,
    basePrivatePriceUsd: 70,
    defaultSccUsd: 110,
    defaultCarbonPriceUsd: 125,
    defaultCoveragePct: 88,
    defaultInstrument: "tax",
    defaultRecycling: "general",
    noteId: "Berhasil memangkas emisi sektor pemanas dan transportasi sambil menjaga pertumbuhan PDB melalui pemangkasan pajak tenaga kerja secara paralel.",
  },
  {
    id: "singapore_tax",
    country: "Singapura (Pajak Bertahap ASEAN)",
    shortLabel: "Singapura",
    code: "SGP",
    periodLabel: "2019–2045 · Eskalasi Terjadwal",
    baselineEmissionsMt: 52,
    cleanEnergySharePct: 8,
    coalIntensityPct: 2,
    basePrivatePriceUsd: 58,
    defaultSccUsd: 85,
    defaultCarbonPriceUsd: 35,
    defaultCoveragePct: 80,
    defaultInstrument: "tax",
    defaultRecycling: "green_rd",
    noteId: "Mengadopsi kepastian jadwal kenaikan tarif pajak karbon agar industri dan investor dapat merencanakan dekarbonisasi jangka panjang.",
  },
  {
    id: "canada_dividend",
    country: "Kanada (Carbon Dividend)",
    shortLabel: "Kanada",
    code: "CAN",
    periodLabel: "2019–2045 · Fee & Dividend",
    baselineEmissionsMt: 670,
    cleanEnergySharePct: 30,
    coalIntensityPct: 8,
    basePrivatePriceUsd: 60,
    defaultSccUsd: 90,
    defaultCarbonPriceUsd: 60,
    defaultCoveragePct: 78,
    defaultInstrument: "tax",
    defaultRecycling: "dividend",
    noteId: "Sebagian besar penerimaan pajak karbon dikembalikan langsung sebagai dividen tunai merata ke warga untuk menjaga dukungan politik dan melindungi kelompok bawah.",
  },
  {
    id: "usa_ira",
    country: "Amerika Serikat (Pendekatan Subsidi IRA)",
    shortLabel: "AS (IRA)",
    code: "USA",
    periodLabel: "2022–2045 · Subsidi Teknologi",
    baselineEmissionsMt: 4850,
    cleanEnergySharePct: 24,
    coalIntensityPct: 19,
    basePrivatePriceUsd: 55,
    defaultSccUsd: 90,
    defaultCarbonPriceUsd: 0,
    defaultCoveragePct: 70,
    defaultInstrument: "subsidy",
    defaultRecycling: "green_rd",
    noteId: "Mengutamakan insentif pajak dan subsidi manufaktur energi bersih untuk mempercepat penurunan kurva biaya surya, angin, dan baterai.",
  },
];

export const DEFAULT_CARBON_PARAMS: CarbonPolicyParams = {
  instrument: "hybrid",
  recyclingMode: "dividend",
  carbonPriceUsdPerTon: 30,
  socialCostUsdPerTon: 80,
  subsidyUsdPerTonEq: 20,
  capReductionPct: 35,
  coverageSharePct: 75,
  techLearningRatePct: 2.2,
};

export const CARBON_PRESETS: CarbonPresetDef[] = [
  {
    id: "no_policy",
    label: "Tanpa Kebijakan",
    description: "Pasar bebas tanpa harga karbon atau subsidi hijau.",
    params: {
      instrument: "tax",
      carbonPriceUsdPerTon: 0,
      subsidyUsdPerTonEq: 0,
    },
  },
  {
    id: "pigou_optimal",
    label: "Pajak Optimal Pigou",
    description: "Tarif tepat sama dengan SCC pada cakupan 100%.",
    params: {
      instrument: "tax",
      carbonPriceUsdPerTon: 80,
      socialCostUsdPerTon: 80,
      coverageSharePct: 100,
      recyclingMode: "dividend",
    },
  },
  {
    id: "idn_stepped",
    label: "Transisi RI Bertahap",
    description: "Pajak moderat dipadu subsidi EBT dan dividen rumah tangga.",
    params: {
      instrument: "hybrid",
      carbonPriceUsdPerTon: 25,
      subsidyUsdPerTonEq: 25,
      coverageSharePct: 65,
      recyclingMode: "dividend",
    },
  },
  {
    id: "eu_cap_trade",
    label: "EU ETS & CBAM",
    description: "Kuota emisi ketat dengan daur ulang untuk R&D energi bersih.",
    params: {
      instrument: "cap",
      capReductionPct: 45,
      coverageSharePct: 85,
      recyclingMode: "green_rd",
    },
  },
];

export const CARBON_HISTORICAL_CASES: CarbonHistoricalCase[] = [
  {
    id: "cc_idn",
    profileId: "idn_coal_nze",
    jurisdiction: "Indonesia",
    period: "2025–2045",
    instrumentLabel: "Hibrida (PLTU + EBT)",
    statusLabel: "Kurang Ketat",
    keyLessonId: "Peluang dekarbonisasi terbesar berada di sektor ketenagalistrikan dan kehutanan; subsidi transisi membantu menekan kenaikan tarif listrik selama pajak bertahap diterapkan.",
    histPriceUsd: 10,
    histCoveragePct: 45,
    histCleanSharePct: 14,
    suggestedParams: {
      instrument: "hybrid",
      recyclingMode: "dividend",
      carbonPriceUsdPerTon: 20,
      socialCostUsdPerTon: 80,
      subsidyUsdPerTonEq: 22,
      capReductionPct: 30,
      coverageSharePct: 60,
      techLearningRatePct: 2.4,
    },
  },
  {
    id: "cc_eu",
    profileId: "eu_ets_cbam",
    jurisdiction: "Uni Eropa (EU ETS)",
    period: "2005–2045",
    instrumentLabel: "Cap-and-Trade",
    statusLabel: "Optimal",
    keyLessonId: "Reformasi cadangan stabilitas pasar dan pengetatan kuota berhasil mengangkat harga izin karbon menuju kisaran biaya sosial.",
    histPriceUsd: 78,
    histCoveragePct: 75,
    histCleanSharePct: 38,
    suggestedParams: {
      instrument: "cap",
      recyclingMode: "green_rd",
      carbonPriceUsdPerTon: 78,
      socialCostUsdPerTon: 95,
      subsidyUsdPerTonEq: 15,
      capReductionPct: 42,
      coverageSharePct: 80,
      techLearningRatePct: 3.0,
    },
  },
  {
    id: "cc_swe",
    profileId: "sweden_tax",
    jurisdiction: "Swedia",
    period: "1991–2045",
    instrumentLabel: "Pajak Pigouvian",
    statusLabel: "Terlalu Tinggi",
    keyLessonId: "Konsistensi harga karbon tinggi selama lebih dari tiga dekade membuktikan dekarbonisasi cepat dapat berjalan seiring pertumbuhan ekonomi.",
    histPriceUsd: 125,
    histCoveragePct: 88,
    histCleanSharePct: 66,
    suggestedParams: {
      instrument: "tax",
      recyclingMode: "general",
      carbonPriceUsdPerTon: 125,
      socialCostUsdPerTon: 110,
      subsidyUsdPerTonEq: 0,
      capReductionPct: 50,
      coverageSharePct: 90,
      techLearningRatePct: 2.8,
    },
  },
  {
    id: "cc_sgp",
    profileId: "singapore_tax",
    jurisdiction: "Singapura",
    period: "2019–2045",
    instrumentLabel: "Pajak Bertahap",
    statusLabel: "Kurang Ketat",
    keyLessonId: "Kepastian lintasan kenaikan harga karbon memberi sinyal investasi jelas bagi efisiensi industri meski lahan energi surya terbatas.",
    histPriceUsd: 35,
    histCoveragePct: 80,
    histCleanSharePct: 8,
    suggestedParams: {
      instrument: "tax",
      recyclingMode: "green_rd",
      carbonPriceUsdPerTon: 35,
      socialCostUsdPerTon: 85,
      subsidyUsdPerTonEq: 15,
      capReductionPct: 28,
      coverageSharePct: 82,
      techLearningRatePct: 2.1,
    },
  },
  {
    id: "cc_can",
    profileId: "canada_dividend",
    jurisdiction: "Kanada",
    period: "2019–2045",
    instrumentLabel: "Pajak + Dividen",
    statusLabel: "Kurang Ketat",
    keyLessonId: "Mengembalikan penerimaan pajak karbon sebagai transfer tunai langsung mengurangi beban regresif bagi rumah tangga berpendapatan rendah.",
    histPriceUsd: 60,
    histCoveragePct: 78,
    histCleanSharePct: 30,
    suggestedParams: {
      instrument: "tax",
      recyclingMode: "dividend",
      carbonPriceUsdPerTon: 60,
      socialCostUsdPerTon: 90,
      subsidyUsdPerTonEq: 10,
      capReductionPct: 35,
      coverageSharePct: 80,
      techLearningRatePct: 2.4,
    },
  },
  {
    id: "cc_usa",
    profileId: "usa_ira",
    jurisdiction: "Amerika Serikat",
    period: "2022–2045",
    instrumentLabel: "Subsidi Energi Bersih",
    statusLabel: "Kurang Ketat",
    keyLessonId: "Subsidi mempercepat adopsi teknologi tanpa menaikkan harga energi, tetapi membebani APBN dibanding instrumen berbasis harga karbon.",
    histPriceUsd: 0,
    histCoveragePct: 70,
    histCleanSharePct: 24,
    suggestedParams: {
      instrument: "subsidy",
      recyclingMode: "green_rd",
      carbonPriceUsdPerTon: 0,
      socialCostUsdPerTon: 90,
      subsidyUsdPerTonEq: 48,
      capReductionPct: 30,
      coverageSharePct: 70,
      techLearningRatePct: 3.4,
    },
  },
];

export function loadSavedCarbonScenarios(): SavedCarbonScenario[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_CARBON_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.slice(0, MAX_SAVED_SCENARIOS) : [];
  } catch {
    return [];
  }
}

export function saveCarbonScenario(
  name: string,
  profile: CarbonCountryProfile,
  params: CarbonPolicyParams,
  outcome: CarbonSimulationOutcome
): SavedCarbonScenario[] {
  const existing = loadSavedCarbonScenarios();
  const cleanName =
    name.trim() || `${profile.shortLabel} · ${INSTRUMENT_LABELS[params.instrument]}`;
  const entry: SavedCarbonScenario = {
    id: `cb_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: cleanName.slice(0, 48),
    createdAt: new Date().toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }),
    profileId: profile.id,
    countryLabel: profile.shortLabel,
    instrumentLabel: INSTRUMENT_LABELS[params.instrument],
    effectivePriceUsd: outcome.effectivePriceUsd,
    emissionReductionPct: outcome.emissionReductionPct,
    netWelfareGainBillionUsd: outcome.netWelfareGainBillionUsd,
    cleanShare2045Pct: outcome.cleanShare2045Pct,
    policyStatusLabel: outcome.policyStatusLabel,
    params: { ...params },
  };
  const next = [entry, ...existing].slice(0, MAX_SAVED_SCENARIOS);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_CARBON_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }
  return next;
}

export function deleteCarbonScenario(id: string): SavedCarbonScenario[] {
  const next = loadSavedCarbonScenarios().filter((s) => s.id !== id);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_CARBON_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }
  return next;
}

export function clearCarbonScenarios(): SavedCarbonScenario[] {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(STORAGE_CARBON_KEY);
    } catch {
      // ignore
    }
  }
  return [];
}
