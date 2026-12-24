export type ShockPattern = "boom_bust" | "super_cycle" | "sustained_bust" | "volatile";

export type DutchDiseaseRiskLevel = "Rendah" | "Moderat" | "Tinggi" | "Kritis";

export interface CountryCommodityProfile {
  id: string;
  country: string;
  shortLabel: string;
  code: string;
  commodityFocus: string;
  periodLabel: string;
  /** Initial GDP shares (sum ≈ 100%) */
  commoditySharePct: number;
  manufacturingSharePct: number;
  nonTradableSharePct: number;
  /** Structural share of commodity windfall entering fiscal revenues */
  fiscalDependence: number;
  /** Institutional quality & governance buffer (0.2 weak .. 1.0 strong) */
  governanceScore: number;
  /** Baseline elasticity of labor/capital shift out of manufacturing */
  defaultResourceElasticity: number;
  /** Starting sovereign wealth fund balance (% GDP) */
  initialSwfPctGdp: number;
  noteId: string;
}

export interface CommodityPolicyParams {
  /** Peak commodity price shock amplitude relative to trend (-40..+120 %) */
  shockAmplitudePct: number;
  /** Shape of the 20-year commodity price cycle */
  shockPattern: ShockPattern;
  /** Share of positive fiscal windfall saved in Sovereign Wealth Fund (0..0.85) */
  swfSavingShare: number;
  /** Counter-cyclical fiscal rule discipline (0..1.0) */
  fiscalRuleStrictness: number;
  /** Share of positive windfall channeled to downstreaming & manufacturing productivity (0..0.60) */
  downstreamShare: number;
  /** Monetary FX sterilization intensity dampening short-run RER spikes (0..0.80) */
  fxSterilization: number;
  /** Factor movement elasticity from lagging manufacturing to booming/NT sectors (0.10..1.0) */
  resourceMovementElasticity: number;
  /** Real annual return of Sovereign Wealth Fund assets (0.01..0.06) */
  swfRealReturn: number;
}

export interface CommodityPresetDef {
  id: string;
  label: string;
  description: string;
  params: Partial<CommodityPolicyParams>;
}

export interface CommodityTimelinePoint {
  year: number;
  label: string;
  priceIndex: number;
  rerIndex: number;
  commodityIndex: number;
  manufacturingIndex: number;
  nonTradableIndex: number;
  swfPctGdp: number;
  fiscalBalancePctGdp: number;
  windfallPctGdp: number;
  downstreamBonusPct: number;
}

export interface CommoditySimulationOutcome {
  timeline: CommodityTimelinePoint[];
  manufacturingEndIndex: number;
  manufacturingTroughIndex: number;
  manufacturingChangePct: number;
  peakRerAppreciationPct: number;
  finalRerPctVsBase: number;
  finalSwfPctGdp: number;
  worstBustFiscalPct: number;
  peakCommodityIndex: number;
  downstreamCumulativePct: number;
  dutchDiseaseScore: number;
  dutchDiseaseRiskLabel: DutchDiseaseRiskLevel;
  narrativeId: string;
}

export interface SwfSensitivityPoint {
  swfSavingPct: number;
  peakRerAppreciationPct: number;
  manufacturingEndIndex: number;
  finalSwfPctGdp: number;
  worstBustFiscalPct: number;
  dutchDiseaseScore: number;
}

export interface ShockSensitivityPoint {
  shockAmplitudePct: number;
  peakRerAppreciationPct: number;
  manufacturingEndIndex: number;
  finalSwfPctGdp: number;
  worstBustFiscalPct: number;
  dutchDiseaseScore: number;
}

export interface HistoricalCaseStudy {
  id: string;
  profileId: string;
  country: string;
  period: string;
  commodity: string;
  outcomeLabel: DutchDiseaseRiskLevel;
  color: string;
  keyLessonId: string;
  /** Empirical benchmark metrics for comparative display */
  histRerPeakPct: number;
  histMfgDeltaPct: number;
  histSwfPctGdp: number;
  suggestedParams: CommodityPolicyParams;
}

export interface SavedCommodityScenario {
  id: string;
  name: string;
  createdAt: string;
  profileId: string;
  countryLabel: string;
  patternLabel: string;
  manufacturingEndIndex: number;
  peakRerAppreciationPct: number;
  finalSwfPctGdp: number;
  worstBustFiscalPct: number;
  dutchDiseaseScore: number;
  dutchDiseaseRiskLabel: DutchDiseaseRiskLevel;
  params: CommodityPolicyParams;
}

const STORAGE_COMMODITY_KEY = "ei_commodity_scenarios_v1";
const MAX_SAVED_SCENARIOS = 6;
const HORIZON_YEARS = 20;

function round1(n: number): number {
  return Math.round((n + Number.EPSILON) * 10) / 10;
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

export const SHOCK_PATTERN_LABELS: Record<ShockPattern, string> = {
  boom_bust: "Boom–Bust Tajam",
  super_cycle: "Super-Cycle Panjang",
  sustained_bust: "Penurunan Struktural",
  volatile: "Volatil Dua Gelombang",
};

/**
 * Generates normalized shock factor s(t) ∈ [-1, 1] across t = 0..20
 * multiplied by amplitudePct / 100 to form commodity price index (base 100).
 */
export function computeShockSeries(
  pattern: ShockPattern,
  amplitudePct: number,
  horizon = HORIZON_YEARS
): number[] {
  const amp = clamp(amplitudePct, -40, 120) / 100;
  const out: number[] = [];

  for (let t = 0; t <= horizon; t++) {
    let shape = 0;
    if (pattern === "boom_bust") {
      if (t === 0) shape = 0;
      else if (t <= 6) shape = Math.sin((t / 6) * (Math.PI / 2));
      else if (t <= 12) shape = Math.cos(((t - 6) / 6) * Math.PI) * 0.65 + 0.35;
      else shape = -0.35 * Math.exp(-((t - 13) / 6) * 0.9) - 0.1 * Math.sin(((t - 12) / 8) * Math.PI);
      if (t >= 7 && t <= 12) {
        // Smooth transition from +1 at t=6 to -0.32 at t=12
        const u = (t - 6) / 6;
        shape = 1 - 1.32 * Math.pow(u, 1.15);
      }
      if (t > 12) {
        const u = (t - 12) / 8;
        shape = -0.32 * (1 - u * 0.65);
      }
    } else if (pattern === "super_cycle") {
      if (t <= 5) shape = Math.sin((t / 5) * (Math.PI / 2));
      else if (t <= 14) shape = 0.92 + 0.08 * Math.cos(((t - 5) / 9) * Math.PI);
      else {
        const u = (t - 14) / 6;
        shape = 0.84 - 0.52 * u;
      }
    } else if (pattern === "sustained_bust") {
      const mag = -Math.max(0.25, Math.abs(amp));
      const signDir = amp === 0 ? -0.35 : mag;
      // Direct negative trajectory regardless of positive slider input
      const progress = 1 - Math.exp(-t / 4.5);
      out.push(round1(clamp(100 * (1 + signDir * progress), 35, 240)));
      continue;
    } else {
      // volatile twin-wave
      const env = Math.min(1, t / 2.5) * Math.exp(-Math.max(0, t - 14) / 14);
      shape = env * Math.sin((t / 10) * 2 * Math.PI);
    }
    const price = clamp(100 * (1 + amp * shape), 35, 250);
    out.push(round1(price));
  }
  return out;
}

export function classifyDutchDiseaseRisk(score: number): DutchDiseaseRiskLevel {
  if (score < 28) return "Rendah";
  if (score < 50) return "Moderat";
  if (score < 72) return "Tinggi";
  return "Kritis";
}

/**
 * Discrete 3-sector Corden–Neary (1982) simulation over 20 years.
 * Captures spending effect (RER appreciation), resource movement effect
 * (factor pull out of manufacturing), SWF sterilization, counter-cyclical
 * fiscal buffers, and downstream value-added investment.
 */
export function runCommodityCycleSimulation(
  profile: CountryCommodityProfile,
  rawParams: CommodityPolicyParams
): CommoditySimulationOutcome {
  const swfShare = clamp(rawParams.swfSavingShare, 0, 0.85);
  const fiscalRule = clamp(rawParams.fiscalRuleStrictness, 0, 1.0);
  const rawDownstream = clamp(rawParams.downstreamShare, 0, 0.6);
  // Ensure SWF + downstream allocations never exceed 95% of positive windfall
  const allocationScale = swfShare + rawDownstream > 0.95 ? 0.95 / (swfShare + rawDownstream) : 1;
  const effSwfShare = swfShare * allocationScale;
  const effDownstreamShare = rawDownstream * allocationScale;

  const fxSteril = clamp(rawParams.fxSterilization, 0, 0.8);
  const rmElasticity = clamp(rawParams.resourceMovementElasticity, 0.1, 1.0);
  const swfReturn = clamp(rawParams.swfRealReturn, 0.01, 0.06);

  const prices = computeShockSeries(rawParams.shockPattern, rawParams.shockAmplitudePct);
  const gov = clamp(profile.governanceScore, 0.2, 1.0);
  const commWeight = profile.commoditySharePct / 100;
  const fisDep = clamp(profile.fiscalDependence, 0.08, 0.85);

  const timeline: CommodityTimelinePoint[] = [];

  let rerGap = 0; // % deviation from equilibrium 100
  let mfgIdx = 100;
  let ntIdx = 100;
  let commIdx = 100;
  let swfPct = profile.initialSwfPctGdp;
  let downstreamCapital = 0; // accumulated productivity buffer (% boost)
  let structuralDrift = 0; // accumulated pro-cyclical spending rigidity

  let peakRerAppreciation = 0;
  let mfgTrough = 100;
  let worstBustFiscal = 0;
  let peakCommodity = 100;

  for (let t = 0; t <= HORIZON_YEARS; t++) {
    const priceIdx = prices[t];
    const relShock = priceIdx / 100 - 1; // e.g., +0.60 at +60% price boom

    // Raw commodity export windfall (% of initial GDP)
    const windfallPctGdp = commWeight * relShock * 100;
    // Portion flowing through public budget / domestic fiscal channel
    const fiscalWindfall = windfallPctGdp * (0.45 + 0.55 * fisDep);

    let savedToSwf = 0;
    let toDownstream = 0;
    let drawdownFromSwf = 0;
    let domesticSpendingShock = 0;

    if (fiscalWindfall >= 0) {
      savedToSwf = fiscalWindfall * effSwfShare;
      toDownstream = fiscalWindfall * effDownstreamShare * (0.55 + 0.45 * gov);
      const unsterilized = fiscalWindfall - savedToSwf - fiscalWindfall * effDownstreamShare;
      // Low fiscal rule discipline lets spending ratchet upward pro-cyclically
      domesticSpendingShock = unsterilized * (1.0 - fiscalRule * 0.42);
      structuralDrift = Math.min(8, structuralDrift * 0.88 + domesticSpendingShock * (1 - fiscalRule) * 0.22);
    } else {
      // Negative shock (bust): use SWF buffer if available & rule-governed
      const shortfall = Math.abs(fiscalWindfall);
      const maxBuffer = swfPct * (0.14 + 0.14 * fiscalRule);
      drawdownFromSwf = Math.min(maxBuffer, shortfall * (0.35 + 0.45 * fiscalRule));
      domesticSpendingShock = -(shortfall - drawdownFromSwf * 0.75);
      structuralDrift = Math.max(0, structuralDrift * (0.94 - fiscalRule * 0.08));
    }

    // Sustainable bird-in-hand payout from SWF interest
    const sustainablePayout = t === 0 ? 0 : swfPct * swfReturn * (0.85 - fiscalRule * 0.15);
    const swfInterest = t === 0 ? 0 : swfPct * swfReturn;

    if (t > 0) {
      swfPct = Math.max(
        0,
        swfPct + swfInterest + savedToSwf - sustainablePayout - drawdownFromSwf
      );
      // Downstream capital builds value-added manufacturing resilience gradually (with depreciation)
      downstreamCapital = downstreamCapital * 0.92 + toDownstream * (0.65 + 0.35 * gov);
    }

    // Spending effect → Real Exchange Rate (higher RER = appreciation, hurting tradables)
    const rawRerPressure =
      (domesticSpendingShock + structuralDrift * 0.45 + Math.max(0, windfallPctGdp) * 0.22 * (1 - effSwfShare)) *
      (1 - fxSteril * 0.55) *
      (1.15 - gov * 0.25);

    if (t > 0) {
      // Gradual adjustment with asymmetric stickiness on downside
      const adjustSpeed = rawRerPressure > rerGap ? 0.52 : 0.36;
      rerGap = clamp(rerGap + (rawRerPressure - rerGap) * adjustSpeed, -28, 72);
    }

    // Resource movement effect → pulls factors from lagging manufacturing into booming & NT sectors
    const boomPull = Math.max(0, relShock) * rmElasticity * (8 + commWeight * 22);
    const competLoss = Math.max(0, rerGap) * (0.34 + rmElasticity * 0.30);
    const competGain = Math.min(0, rerGap) * 0.08; // partial help when RER depreciates

    // Downstream productivity offsets Dutch Disease contraction over medium term
    const downstreamBoost = Math.min(20, downstreamCapital * 0.72);

    if (t > 0) {
      // Booming commodity sector responds to price incentive and investment lag
      const targetComm = clamp(100 + relShock * 28 + Math.max(0, windfallPctGdp) * 0.65, 62, 165);
      commIdx = commIdx + (targetComm - commIdx) * 0.42;

      // Non-tradable sector benefits directly from spending effect & RER appreciation
      const targetNt = clamp(100 + domesticSpendingShock * 1.45 + rerGap * 0.48 + structuralDrift * 0.6, 78, 158);
      ntIdx = ntIdx + (targetNt - ntIdx) * 0.46;

      // Lagging manufacturing experiences Dutch Disease contraction + hysteresis vs downstream boost
      const targetMfg = clamp(100 - competLoss - boomPull * 0.65 - competGain + downstreamBoost, 52, 132);
      // Downside adjusts faster than organic recovery (hysteresis of deindustrialization)
      const mfgSpeed = targetMfg < mfgIdx ? 0.52 : 0.20 + downstreamShareBonus(effDownstreamShare);
      mfgIdx = mfgIdx + (targetMfg - mfgIdx) * mfgSpeed;
    }

    // Fiscal balance (% GDP): baseline -1.5% + net revenue kept - pro-cyclical drift + SWF payout
    const fiscalBal = clamp(
      -1.5 +
        (fiscalWindfall - savedToSwf - fiscalWindfall * Math.max(0, effDownstreamShare * 0.35)) *
          (0.38 + fiscalRule * 0.42) -
        structuralDrift * 0.95 +
        sustainablePayout * 0.85 +
        drawdownFromSwf * 0.65,
      -16,
      14
    );

    if (t > 0) {
      peakRerAppreciation = Math.max(peakRerAppreciation, rerGap);
      mfgTrough = Math.min(mfgTrough, mfgIdx);
      worstBustFiscal = Math.min(worstBustFiscal, fiscalBal);
      peakCommodity = Math.max(peakCommodity, commIdx);
    }

    timeline.push({
      year: t,
      label: `Thn ${t}`,
      priceIndex: round1(priceIdx),
      rerIndex: round1(100 + rerGap),
      commodityIndex: round1(commIdx),
      manufacturingIndex: round1(mfgIdx),
      nonTradableIndex: round1(ntIdx),
      swfPctGdp: round1(swfPct),
      fiscalBalancePctGdp: round2(fiscalBal),
      windfallPctGdp: round2(windfallPctGdp),
      downstreamBonusPct: round1(downstreamBoost),
    });
  }

  const last = timeline[timeline.length - 1];
  const mfgChangePct = round1(last.manufacturingIndex - 100);
  const mfgShortfall = Math.max(0, 100 - mfgTrough) * 0.65 + Math.max(0, 100 - last.manufacturingIndex) * 0.35;
  const rerPenalty = Math.max(0, peakRerAppreciation) * 0.95;
  const bustPenalty = Math.max(0, Math.abs(Math.min(0, worstBustFiscal)) - 2.5) * 4.2;
  const swfMitigation = Math.min(18, last.swfPctGdp * 0.25);
  const dutchDiseaseScore = Math.round(
    clamp(mfgShortfall * 1.45 + rerPenalty + bustPenalty - swfMitigation, 0, 100)
  );
  const riskLabel = classifyDutchDiseaseRisk(dutchDiseaseScore);

  const narrativeId = buildNarrative(
    profile,
    rawParams,
    last.manufacturingIndex,
    peakRerAppreciation,
    last.swfPctGdp,
    worstBustFiscal,
    riskLabel
  );

  return {
    timeline,
    manufacturingEndIndex: round1(last.manufacturingIndex),
    manufacturingTroughIndex: round1(mfgTrough),
    manufacturingChangePct: mfgChangePct,
    peakRerAppreciationPct: round1(peakRerAppreciation),
    finalRerPctVsBase: round1(last.rerIndex - 100),
    finalSwfPctGdp: round1(last.swfPctGdp),
    worstBustFiscalPct: round2(worstBustFiscal),
    peakCommodityIndex: round1(peakCommodity),
    downstreamCumulativePct: round1(last.downstreamBonusPct),
    dutchDiseaseScore,
    dutchDiseaseRiskLabel: riskLabel,
    narrativeId,
  };
}

function downstreamShareBonus(share: number): number {
  return clamp(share * 0.25, 0, 0.14);
}

function buildNarrative(
  profile: CountryCommodityProfile,
  params: CommodityPolicyParams,
  mfgEnd: number,
  peakRer: number,
  swfEnd: number,
  worstFiscal: number,
  risk: DutchDiseaseRiskLevel
): string {
  const patternTxt = SHOCK_PATTERN_LABELS[params.shockPattern].toLowerCase();
  const mfgDelta = mfgEnd - 100;
  const mfgPhrase =
    mfgDelta >= 1
      ? `tumbuh +${mfgDelta.toFixed(1)}% berkat dukungan hilirisasi dan stabilitas kurs`
      : mfgDelta <= -2
      ? `terkontraksi ${mfgDelta.toFixed(1)}% akibat penguatan kurs riil dan perpindahan faktor produksi`
      : `relatif bertahan (${mfgDelta >= 0 ? "+" : ""}${mfgDelta.toFixed(1)}%)`;

  return `Pada profil ${profile.shortLabel} dengan pola ${patternTxt} (${params.shockAmplitudePct >= 0 ? "+" : ""}${params.shockAmplitudePct}%), nilai tukar riil memuncak +${peakRer.toFixed(1)}% di atas ekuilibrium. Sektor manufaktur akhir ${mfgPhrase}, saldo Dana Abadi mencapai ${swfEnd.toFixed(1)}% PDB, dan defisit fiskal terburuk tercatat ${worstFiscal.toFixed(2)}% PDB (risiko Dutch Disease: ${risk}).`;
}

export function buildSwfSensitivitySweep(
  profile: CountryCommodityProfile,
  baseParams: CommodityPolicyParams
): SwfSensitivityPoint[] {
  const shares = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8];
  return shares.map((s) => {
    const out = runCommodityCycleSimulation(profile, {
      ...baseParams,
      swfSavingShare: s,
    });
    return {
      swfSavingPct: Math.round(s * 100),
      peakRerAppreciationPct: out.peakRerAppreciationPct,
      manufacturingEndIndex: out.manufacturingEndIndex,
      finalSwfPctGdp: out.finalSwfPctGdp,
      worstBustFiscalPct: out.worstBustFiscalPct,
      dutchDiseaseScore: out.dutchDiseaseScore,
    };
  });
}

export function buildShockSensitivitySweep(
  profile: CountryCommodityProfile,
  baseParams: CommodityPolicyParams
): ShockSensitivityPoint[] {
  const shocks = [-40, -20, 0, 20, 40, 60, 80, 100, 120];
  return shocks.map((amp) => {
    const out = runCommodityCycleSimulation(profile, {
      ...baseParams,
      shockAmplitudePct: amp,
    });
    return {
      shockAmplitudePct: amp,
      peakRerAppreciationPct: out.peakRerAppreciationPct,
      manufacturingEndIndex: out.manufacturingEndIndex,
      finalSwfPctGdp: out.finalSwfPctGdp,
      worstBustFiscalPct: out.worstBustFiscalPct,
      dutchDiseaseScore: out.dutchDiseaseScore,
    };
  });
}

export const COUNTRY_COMMODITY_PROFILES: CountryCommodityProfile[] = [
  {
    id: "idn_nickel_coal",
    country: "Indonesia (Batu Bara, CPO & Hilirisasi Nikel)",
    shortLabel: "Indonesia",
    code: "IDN",
    commodityFocus: "Nikel, Batu Bara & Sawit",
    periodLabel: "2003–2024 · Evaluasi Transisi",
    commoditySharePct: 18,
    manufacturingSharePct: 19,
    nonTradableSharePct: 63,
    fiscalDependence: 0.34,
    governanceScore: 0.62,
    defaultResourceElasticity: 0.55,
    initialSwfPctGdp: 1.0,
    noteId: "Mengalami deindustrialisasi prematur bertahap pasca-boom komoditas 2005–2013, kini menguji strategi hilirisasi mineral dan penguatan dana investasi nasional.",
  },
  {
    id: "norway_gpfg",
    country: "Norwegia (Model Dana Abadi GPFG)",
    shortLabel: "Norwegia",
    code: "NOR",
    commodityFocus: "Minyak & Gas Laut Utara",
    periodLabel: "1990–2024 · Acuan Emas",
    commoditySharePct: 22,
    manufacturingSharePct: 12,
    nonTradableSharePct: 66,
    fiscalDependence: 0.55,
    governanceScore: 0.96,
    defaultResourceElasticity: 0.38,
    initialSwfPctGdp: 42.0,
    noteId: "Hampir seluruh surplus energi disterilkan ke luar negeri lewat Government Pension Fund Global dengan aturan penarikan hasil riil ~3%/tahun.",
  },
  {
    id: "netherlands_groningen",
    country: "Belanda (Gas Groningen 1960–1980)",
    shortLabel: "Belanda",
    code: "NLD",
    commodityFocus: "Gas Alam Groningen",
    periodLabel: "1960–1980 · Kasus Klasik",
    commoditySharePct: 14,
    manufacturingSharePct: 24,
    nonTradableSharePct: 62,
    fiscalDependence: 0.4,
    governanceScore: 0.84,
    defaultResourceElasticity: 0.68,
    initialSwfPctGdp: 0,
    noteId: "Asal istilah 'Dutch Disease': belanja sosial ekspansif memicu penguatan gulden dan lonjakan upah yang menggerus daya saing ekspor manufaktur.",
  },
  {
    id: "australia_mining",
    country: "Australia (Mining Boom 2003–2014)",
    shortLabel: "Australia",
    code: "AUS",
    commodityFocus: "Bijih Besi & LNG",
    periodLabel: "2003–2014 · Kurs Mengambang",
    commoditySharePct: 16,
    manufacturingSharePct: 11,
    nonTradableSharePct: 73,
    fiscalDependence: 0.3,
    governanceScore: 0.9,
    defaultResourceElasticity: 0.5,
    initialSwfPctGdp: 5.0,
    noteId: "Dolar Australia menguat tajam di atas paritas USD selama boom Asia, menekan manufaktur otomotif namun tetap terbantu institusi moneter kredibel.",
  },
  {
    id: "chile_copper",
    country: "Chile (Aturan Fiskal Tembaga)",
    shortLabel: "Chile",
    code: "CHL",
    commodityFocus: "Tembaga & Litium",
    periodLabel: "2001–2024 · Counter-Cyclical",
    commoditySharePct: 19,
    manufacturingSharePct: 14,
    nonTradableSharePct: 67,
    fiscalDependence: 0.38,
    governanceScore: 0.78,
    defaultResourceElasticity: 0.52,
    initialSwfPctGdp: 8.5,
    noteId: "Menggunakan komite independen untuk menetapkan harga referensi tembaga jangka panjang sehingga belanja publik tetap stabil saat harga jatuh.",
  },
  {
    id: "nigeria_oil",
    country: "Nigeria (Siklus Minyak & Kutukan SDA)",
    shortLabel: "Nigeria",
    code: "NGA",
    commodityFocus: "Minyak Mentah",
    periodLabel: "1970–2024 · Risiko Tinggi",
    commoditySharePct: 30,
    manufacturingSharePct: 9,
    nonTradableSharePct: 61,
    fiscalDependence: 0.75,
    governanceScore: 0.34,
    defaultResourceElasticity: 0.78,
    initialSwfPctGdp: 0.5,
    noteId: "Ketergantungan fiskal ekstrem pada minyak tanpa sterilisasi kuat menyebabkan kontraksi pertanian-manufaktur dan krisis defisit tajam setiap harga anjlok.",
  },
];

export const DEFAULT_COMMODITY_PARAMS: CommodityPolicyParams = {
  shockAmplitudePct: 60,
  shockPattern: "boom_bust",
  swfSavingShare: 0.25,
  fiscalRuleStrictness: 0.45,
  downstreamShare: 0.15,
  fxSterilization: 0.3,
  resourceMovementElasticity: 0.55,
  swfRealReturn: 0.035,
};

export const COMMODITY_PRESETS: CommodityPresetDef[] = [
  {
    id: "laissez_faire",
    label: "Biarkan Pasar",
    description: "Tanpa Dana Abadi dan belanja pro-siklikal penuh.",
    params: {
      swfSavingShare: 0,
      fiscalRuleStrictness: 0.1,
      downstreamShare: 0.05,
      fxSterilization: 0.05,
      shockPattern: "boom_bust",
      shockAmplitudePct: 70,
    },
  },
  {
    id: "norway_rule",
    label: "Model Norwegia",
    description: "Sterilisasi tinggi ke SWF dan disiplin aturan fiskal ketat.",
    params: {
      swfSavingShare: 0.75,
      fiscalRuleStrictness: 0.9,
      downstreamShare: 0.1,
      fxSterilization: 0.65,
      shockPattern: "boom_bust",
      shockAmplitudePct: 70,
    },
  },
  {
    id: "managed_downstream",
    label: "Hilirisasi Terkelola",
    description: "Kombinasi tabungan SWF moderat dan investasi nilai tambah manufaktur.",
    params: {
      swfSavingShare: 0.35,
      fiscalRuleStrictness: 0.65,
      downstreamShare: 0.42,
      fxSterilization: 0.45,
      shockPattern: "super_cycle",
      shockAmplitudePct: 60,
    },
  },
  {
    id: "bust_stress",
    label: "Uji Krisis Bust",
    description: "Penurunan harga struktural untuk menguji bantalan fiskal.",
    params: {
      shockPattern: "sustained_bust",
      shockAmplitudePct: -35,
    },
  },
];

export const HISTORICAL_CASE_STUDIES: HistoricalCaseStudy[] = [
  {
    id: "case_idn",
    profileId: "idn_nickel_coal",
    country: "Indonesia",
    period: "2003–2024",
    commodity: "Batu Bara, CPO & Nikel",
    outcomeLabel: "Moderat",
    color: "#E3120B",
    keyLessonId: "Boom 2005–2013 menekan porsi manufaktur terhadap PDB dari ~28% ke ~20%; kebijakan hilirisasi mineral kini berupaya menahan kebocoran nilai tambah sambil membutuhkan bantalan fiskal menghadapi siklus.",
    histRerPeakPct: 22.0,
    histMfgDeltaPct: -8.5,
    histSwfPctGdp: 1.5,
    suggestedParams: {
      shockAmplitudePct: 65,
      shockPattern: "boom_bust",
      swfSavingShare: 0.18,
      fiscalRuleStrictness: 0.55,
      downstreamShare: 0.32,
      fxSterilization: 0.35,
      resourceMovementElasticity: 0.55,
      swfRealReturn: 0.035,
    },
  },
  {
    id: "case_nor",
    profileId: "norway_gpfg",
    country: "Norwegia",
    period: "1990–2024",
    commodity: "Minyak & Gas",
    outcomeLabel: "Rendah",
    color: "#146C43",
    keyLessonId: "Kunci keberhasilan Norwegia bukan hanya ukuran cadangan minyak, melainkan isolasi arus kas ekspor melalui GPFG dan aturan penarikan imbal hasil riil yang dipatuhi lintas rezim politik.",
    histRerPeakPct: 9.0,
    histMfgDeltaPct: -1.8,
    histSwfPctGdp: 250.0,
    suggestedParams: {
      shockAmplitudePct: 65,
      shockPattern: "super_cycle",
      swfSavingShare: 0.78,
      fiscalRuleStrictness: 0.92,
      downstreamShare: 0.12,
      fxSterilization: 0.7,
      resourceMovementElasticity: 0.38,
      swfRealReturn: 0.04,
    },
  },
  {
    id: "case_nld",
    profileId: "netherlands_groningen",
    country: "Belanda (Groningen)",
    period: "1960–1980",
    commodity: "Gas Alam",
    outcomeLabel: "Tinggi",
    color: "#B45309",
    keyLessonId: "Pendapatan gas yang langsung diserap untuk tunjangan permanen memicu inflasi upah dan penguatan kurs riil, membuat sektor industri kesulitan bersaing ketika harga energi berubah.",
    histRerPeakPct: 28.0,
    histMfgDeltaPct: -14.2,
    histSwfPctGdp: 0,
    suggestedParams: {
      shockAmplitudePct: 75,
      shockPattern: "boom_bust",
      swfSavingShare: 0.02,
      fiscalRuleStrictness: 0.18,
      downstreamShare: 0.05,
      fxSterilization: 0.1,
      resourceMovementElasticity: 0.68,
      swfRealReturn: 0.03,
    },
  },
  {
    id: "case_aus",
    profileId: "australia_mining",
    country: "Australia",
    period: "2003–2014",
    commodity: "Bijih Besi & LNG",
    outcomeLabel: "Moderat",
    color: "#006BA2",
    keyLessonId: "Nilai tukar mengambang menyerap guncangan ekspor dan menjaga inflasi tetap rendah, tetapi tetap memangkas daya saing industri manufaktur tradisional di pesisir timur.",
    histRerPeakPct: 31.0,
    histMfgDeltaPct: -9.8,
    histSwfPctGdp: 12.0,
    suggestedParams: {
      shockAmplitudePct: 80,
      shockPattern: "boom_bust",
      swfSavingShare: 0.25,
      fiscalRuleStrictness: 0.68,
      downstreamShare: 0.15,
      fxSterilization: 0.2,
      resourceMovementElasticity: 0.5,
      swfRealReturn: 0.038,
    },
  },
  {
    id: "case_chl",
    profileId: "chile_copper",
    country: "Chile",
    period: "2001–2024",
    commodity: "Tembaga",
    outcomeLabel: "Rendah",
    color: "#3EBCD2",
    keyLessonId: "Aturan keseimbangan fiskal struktural memisahkan siklus politik anggaran dari ayunan harga tembaga dunia sehingga defisit saat krisis tetap terkendali.",
    histRerPeakPct: 16.0,
    histMfgDeltaPct: -4.1,
    histSwfPctGdp: 18.0,
    suggestedParams: {
      shockAmplitudePct: 60,
      shockPattern: "volatile",
      swfSavingShare: 0.52,
      fiscalRuleStrictness: 0.85,
      downstreamShare: 0.18,
      fxSterilization: 0.45,
      resourceMovementElasticity: 0.52,
      swfRealReturn: 0.032,
    },
  },
  {
    id: "case_nga",
    profileId: "nigeria_oil",
    country: "Nigeria",
    period: "1970–2024",
    commodity: "Minyak Mentah",
    outcomeLabel: "Kritis",
    color: "#75050A",
    keyLessonId: "Ketergantungan tinggi pada satu komoditas dengan minim tabungan penyangga membuat guncangan harga langsung berujung krisis fiskal, depresiasi ekstrem, dan deindustrialisasi.",
    histRerPeakPct: 48.0,
    histMfgDeltaPct: -21.0,
    histSwfPctGdp: 0.6,
    suggestedParams: {
      shockAmplitudePct: 90,
      shockPattern: "boom_bust",
      swfSavingShare: 0.04,
      fiscalRuleStrictness: 0.12,
      downstreamShare: 0.04,
      fxSterilization: 0.08,
      resourceMovementElasticity: 0.78,
      swfRealReturn: 0.03,
    },
  },
];

export function loadSavedCommodityScenarios(): SavedCommodityScenario[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_COMMODITY_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.slice(0, MAX_SAVED_SCENARIOS) : [];
  } catch {
    return [];
  }
}

export function saveCommodityScenario(
  name: string,
  profile: CountryCommodityProfile,
  params: CommodityPolicyParams,
  outcome: CommoditySimulationOutcome
): SavedCommodityScenario[] {
  const existing = loadSavedCommodityScenarios();
  const cleanName =
    name.trim() || `${profile.shortLabel} · ${SHOCK_PATTERN_LABELS[params.shockPattern]}`;
  const entry: SavedCommodityScenario = {
    id: `cc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: cleanName.slice(0, 48),
    createdAt: new Date().toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }),
    profileId: profile.id,
    countryLabel: profile.shortLabel,
    patternLabel: SHOCK_PATTERN_LABELS[params.shockPattern],
    manufacturingEndIndex: outcome.manufacturingEndIndex,
    peakRerAppreciationPct: outcome.peakRerAppreciationPct,
    finalSwfPctGdp: outcome.finalSwfPctGdp,
    worstBustFiscalPct: outcome.worstBustFiscalPct,
    dutchDiseaseScore: outcome.dutchDiseaseScore,
    dutchDiseaseRiskLabel: outcome.dutchDiseaseRiskLabel,
    params: { ...params },
  };
  const next = [entry, ...existing].slice(0, MAX_SAVED_SCENARIOS);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_COMMODITY_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  }
  return next;
}

export function deleteCommodityScenario(id: string): SavedCommodityScenario[] {
  const next = loadSavedCommodityScenarios().filter((s) => s.id !== id);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_COMMODITY_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }
  return next;
}

export function clearCommodityScenarios(): SavedCommodityScenario[] {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(STORAGE_COMMODITY_KEY);
    } catch {
      // ignore
    }
  }
  return [];
}
