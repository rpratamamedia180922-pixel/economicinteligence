export type BankStabilityStatus =
  | "Ekuilibrium Aman"
  | "Rapuh Ganda"
  | "Stres Likuiditas"
  | "Bank Run Kritis";

export interface BankRunParams {
  /** Liquidity Coverage Ratio / liquid reserves (% of short-term deposits, 5–160%) */
  liquidityRatioPct: number;
  /** Initial regulatory Capital Adequacy Ratio / CAR (6–30%) */
  capitalAdequacyPct: number;
  /** Unexpected policy rate hike shock (bps, 0–500) */
  rateHikeShockBps: number;
  /** Share of genuinely impatient depositors needing early liquidity λ (5–40%) */
  impatientSharePct: number;
  /** Share of uninsured / large wholesale corporate deposits (5–95%) */
  uninsuredDepositPct: number;
  /** Digital bank run withdrawal speed multiplier (1.0–5.0x) */
  digitalRunSpeed: number;
  /** Secondary market fire-sale discount on illiquid long-term assets (5–55%) */
  fireSaleDiscountPct: number;
  /** Deposit insurance credibility & coverage (LPS / FDIC, 0–100%) */
  depositInsuranceCoveragePct: number;
  /** Central bank Lender-of-Last-Resort facility headroom (% of assets, 0–60%) */
  lolrFacilityPct: number;
  /** Credit multiplier transmitting bank contraction to real GDP (0.3–1.8) */
  creditRealMultiplier: number;
}

export interface BankRunCaseStudy {
  id: string;
  episode: string;
  shortLabel: string;
  periodLabel: string;
  categoryTag: string;
  subtitleId: string;
  noteId: string;
  keyLessonId: string;
  defaultParams: BankRunParams;
}

export interface PayoffCurvePoint {
  withdrawalPct: number;
  earlyPayoffC1: number;
  patientPayoffC2: number;
  waitAdvantage: number;
  forcedLiquidationPct: number;
}

export interface CreditCrisisQuarterPoint {
  quarter: number;
  label: string;
  remainingDepositsIdx: number;
  liquidBufferIdx: number;
  lolrInjectionIdx: number;
  creditGrowthPct: number;
  realGdpImpactPct: number;
}

export interface BankRunResult {
  /** Critical withdrawal fraction f* (%) where c2 drops below c1, or 100 if run-proof */
  tippingThresholdPct: number;
  /** Effective CAR (%) after mark-to-market bond duration loss */
  effectiveCarPct: number;
  /** Mark-to-market unrealized loss (% of assets) */
  mtmLossPctAssets: number;
  /** Peak real-sector credit contraction (%) */
  peakCreditContractionPct: number;
  /** Peak real GDP output gap impact (%) */
  peakGdpImpactPct: number;
  /** Probability/severity score of systemic run (0–100) */
  fragilityScore: number;
  stabilityStatus: BankStabilityStatus;
  /** Whether a pure coordination bank run equilibrium exists */
  dualEquilibriumExists: boolean;
  payoffCurve: PayoffCurvePoint[];
  timeline: CreditCrisisQuarterPoint[];
  narrativeId: string;
}

export interface LcrUninsuredCell {
  liquidityRatioPct: number;
  uninsuredDepositPct: number;
  tippingThresholdPct: number;
  fragilityScore: number;
}

export interface RateFireSaleCell {
  rateHikeShockBps: number;
  fireSaleDiscountPct: number;
  effectiveCarPct: number;
  peakCreditContractionPct: number;
}

export interface SafetyNetSweepPoint {
  safetyNetCoveragePct: number;
  tippingThresholdPct: number;
  fragilityScore: number;
  peakCreditContractionPct: number;
  effectiveCarPct: number;
}

export interface BankRunPreset {
  id: string;
  label: string;
  description: string;
  params: Partial<BankRunParams>;
}

export interface SavedBankRunScenario {
  id: string;
  name: string;
  createdAt: string;
  caseId: string;
  episodeLabel: string;
  params: BankRunParams;
  tippingThresholdPct: number;
  effectiveCarPct: number;
  peakCreditContractionPct: number;
  fragilityScore: number;
  stabilityStatus: BankStabilityStatus;
}

const STORAGE_KEY = "ei_bank_run_credit_scenarios_v1";
const MAX_SAVED_SCENARIOS = 6;
const QUARTERS = 16;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

function round2(v: number): number {
  return Math.round(v * 100) / 100;
}

export const BANK_RUN_CASE_STUDIES: BankRunCaseStudy[] = [
  {
    id: "id_modern_kssk",
    episode: "Perbankan Indonesia Modern (Kerangka LPS & Basel III)",
    shortLabel: "RI Modern",
    periodLabel: "2020–2026",
    categoryTag: "Kasus RI · Ketahanan KSSK",
    subtitleId:
      "CAR ~25%, LCR di atas 120%, penjaminan ritel LPS Rp2 miliar, dan akses PLJP Bank Indonesia.",
    noteId:
      "Pasca-reformasi arsitektur keuangan 1998 dan 2008, mayoritas rekening ritel perbankan Indonesia dijamin penuh oleh LPS serta disangga rasio modal (CAR) tinggi dan likuiditas SBN/BI, menjaga ambang tipping tetap jauh di atas skenario normal.",
    keyLessonId:
      "Kombinasi CAR tebal, basis dana pihak ketiga (DPK) ritel terjamin LPS, dan akses repo/PLJP yang jelas melenyapkan insentif lari bank.",
    defaultParams: {
      liquidityRatioPct: 125,
      capitalAdequacyPct: 24,
      rateHikeShockBps: 150,
      impatientSharePct: 15,
      uninsuredDepositPct: 34,
      digitalRunSpeed: 2.0,
      fireSaleDiscountPct: 14,
      depositInsuranceCoveragePct: 82,
      lolrFacilityPct: 40,
      creditRealMultiplier: 0.9,
    },
  },
  {
    id: "id_1998_blbi",
    episode: "Krisis Perbankan Indonesia (1997–1998)",
    shortLabel: "RI 1998",
    periodLabel: "1997–1998",
    categoryTag: "Kasus RI · Sebelum LPS",
    subtitleId:
      "Belum adanya LPS, likuiditas cekak, lonjakan suku bunga SBI, dan penutupan 16 bank memicu bank run sistemik.",
    noteId:
      "Ketika 16 bank ditutup tanpa skema penjaminan eksplisit yang kredibel, nasabah segera melakukan penarikan massal (flight to quality) ke bank BUMN/asing, memaksa BI mengucurkan BLBI di tengah lonjakan suku bunga ekstrem dan kontraksi kredit terdalam dalam sejarah RI.",
    keyLessonId:
      "Tanpa penjaminan simpanan yang kredibel dan kejelasan likuiditas darurat sejak awal, guncangan makro cepat berubah menjadi kepanikan sistemik.",
    defaultParams: {
      liquidityRatioPct: 18,
      capitalAdequacyPct: 8,
      rateHikeShockBps: 480,
      impatientSharePct: 28,
      uninsuredDepositPct: 90,
      digitalRunSpeed: 1.5,
      fireSaleDiscountPct: 45,
      depositInsuranceCoveragePct: 10,
      lolrFacilityPct: 20,
      creditRealMultiplier: 1.5,
    },
  },
  {
    id: "id_century_2008",
    episode: "Kasus Bank Century & Perluasan LPS (2008)",
    shortLabel: "Century 2008",
    periodLabel: "2008–2009",
    categoryTag: "Kasus RI · Kering Likuiditas PUAB",
    subtitleId:
      "Guncangan krisis global mengeringkan pasar uang antarbank sebelum batas LPS dinaikkan ke Rp2 miliar.",
    noteId:
      "Di tengah kepanikan Lehman Brothers 2008, pasar antarbank mengerut tajam dan bank menengah menghadapi tekanan penarikan dana besar. Menaikkan plafon penjaminan LPS dari Rp100 juta menjadi Rp2 miliar meredam efek penularan ke sistem perbankan nasional.",
    keyLessonId:
      "Perluasan kredibilitas penjaminan LPS dan kejelasan protokol krisis KSSK mencegah krisis likuiditas satu bank merembet ke kontraksi kredit nasional.",
    defaultParams: {
      liquidityRatioPct: 35,
      capitalAdequacyPct: 11,
      rateHikeShockBps: 250,
      impatientSharePct: 22,
      uninsuredDepositPct: 62,
      digitalRunSpeed: 2.2,
      fireSaleDiscountPct: 30,
      depositInsuranceCoveragePct: 65,
      lolrFacilityPct: 32,
      creditRealMultiplier: 1.15,
    },
  },
  {
    id: "us_svb_2023",
    episode: "Silicon Valley Bank / SVB (AS, 2023)",
    shortLabel: "SVB 2023",
    periodLabel: "Mar 2023",
    categoryTag: "Benchmark Global · Digital Bank Run",
    subtitleId:
      "94% simpanan korporasi tak terjamin FDIC, rugi obligasi HTM akibat kenaikan suku bunga, dan penarikan $42 miliar/hari.",
    noteId:
      "Kenaikan suku bunga The Fed +450 bps memicu rugi mark-to-market besar pada portofolio obligasi jangka panjang SVB. Karena basis nasabahnya didominasi startup teknologi dengan simpanan tak terjamin dan aplikasi mobile banking instan, SVB kolaps dalam 48 jam sebelum The Fed meluncurkan BTFP.",
    keyLessonId:
      "Di era perbankan digital, konsentrasi simpanan tak terjamin berpasangan dengan risiko durasi suku bunga mempercepat kecepatan tipping secara drastis.",
    defaultParams: {
      liquidityRatioPct: 28,
      capitalAdequacyPct: 12,
      rateHikeShockBps: 450,
      impatientSharePct: 20,
      uninsuredDepositPct: 92,
      digitalRunSpeed: 4.8,
      fireSaleDiscountPct: 34,
      depositInsuranceCoveragePct: 20,
      lolrFacilityPct: 22,
      creditRealMultiplier: 1.05,
    },
  },
  {
    id: "ch_credit_suisse",
    episode: "Credit Suisse (Swiss, 2023)",
    shortLabel: "Credit Suisse",
    periodLabel: "2022–2023",
    categoryTag: "Benchmark Global · Krisis Kepercayaan",
    subtitleId:
      "Penarikan perlahan dana nasabah kaya/institusi, pelebaran CDS, hingga likuiditas SNB dan akuisisi UBS.",
    noteId:
      "Meskipun rasio LCR dan modal awal relatif memenuhi aturan, erosi kepercayaan berkelanjutan memicu arus keluar dana nasabah kaya lintas kuartal hingga pasar antarbank menolak eksposur dan otoritas Swiss memfasilitasi penyelamatan darurat.",
    keyLessonId:
      "Likuiditas awal yang tampak memadai tetap dapat terkuras oleh krisis kepercayaan jangka panjang bila porsi dana institusional tak terjamin tinggi.",
    defaultParams: {
      liquidityRatioPct: 95,
      capitalAdequacyPct: 14,
      rateHikeShockBps: 300,
      impatientSharePct: 18,
      uninsuredDepositPct: 78,
      digitalRunSpeed: 3.4,
      fireSaleDiscountPct: 26,
      depositInsuranceCoveragePct: 45,
      lolrFacilityPct: 42,
      creditRealMultiplier: 1.1,
    },
  },
  {
    id: "uk_northern_rock",
    episode: "Northern Rock (Inggris, 2007)",
    shortLabel: "Northern Rock",
    periodLabel: "Sep 2007",
    categoryTag: "Benchmark Global · Wholesale Funding Run",
    subtitleId:
      "Ketergantungan ekstrem pada pendanaan pasar uang grosir dan antrean nasabah akibat skema penjaminan parsial.",
    noteId:
      "Model bisnis yang membiayai KPR jangka panjang dengan pinjaman grosir jangka pendek runtuh saat pasar sekuritisasi membeku, sementara ko-asuransi simpanan (hanya 90% di atas £2.000) mendorong nasabah ritel ikut mengantre menarik dana.",
    keyLessonId:
      "Penjaminan simpanan yang parsial (ko-asuransi) gagal menghentikan kepanikan karena setiap nasabah tetap menghadapi risiko kerugian marginal.",
    defaultParams: {
      liquidityRatioPct: 22,
      capitalAdequacyPct: 10,
      rateHikeShockBps: 200,
      impatientSharePct: 25,
      uninsuredDepositPct: 74,
      digitalRunSpeed: 2.0,
      fireSaleDiscountPct: 32,
      depositInsuranceCoveragePct: 38,
      lolrFacilityPct: 28,
      creditRealMultiplier: 1.25,
    },
  },
];

export const DEFAULT_BANK_RUN_PARAMS: BankRunParams = {
  ...BANK_RUN_CASE_STUDIES[0].defaultParams,
};

export const BANK_RUN_PRESETS: BankRunPreset[] = [
  {
    id: "lps_fortress",
    label: "Benteng LPS & BI (Stabil)",
    description: "LCR 130%, CAR 24%, penjaminan LPS 90%, dan PLJP siap pakai.",
    params: {
      liquidityRatioPct: 130,
      capitalAdequacyPct: 24,
      depositInsuranceCoveragePct: 90,
      lolrFacilityPct: 48,
      uninsuredDepositPct: 30,
    },
  },
  {
    id: "rate_duration_squeeze",
    label: "Guncangan Suku Bunga +450bps",
    description: "Kenaikan suku bunga tajam memukul nilai obligasi HTM dan CAR.",
    params: {
      rateHikeShockBps: 450,
      fireSaleDiscountPct: 35,
      capitalAdequacyPct: 12,
    },
  },
  {
    id: "digital_wholesale_run",
    label: "Digital Run Simpanan Korporasi",
    description: "88% simpanan tak terjamin & kecepatan penarikan digital 4,5x.",
    params: {
      uninsuredDepositPct: 88,
      digitalRunSpeed: 4.5,
      liquidityRatioPct: 32,
      depositInsuranceCoveragePct: 25,
    },
  },
  {
    id: "credit_crunch_shock",
    label: "Fire-Sale & Krisis Kredit",
    description: "Diskon aset 45%, fasilitas LoLR rendah 10%, pengganda kredit 1,5x.",
    params: {
      fireSaleDiscountPct: 45,
      lolrFacilityPct: 10,
      creditRealMultiplier: 1.5,
      liquidityRatioPct: 24,
    },
  },
];

export function runBankRunSimulation(params: BankRunParams): BankRunResult {
  const lcr = clamp(params.liquidityRatioPct / 100, 0.05, 1.6);
  const car = clamp(params.capitalAdequacyPct, 4, 35);
  const rateBps = clamp(params.rateHikeShockBps, 0, 600);
  const lambda = clamp(params.impatientSharePct / 100, 0.05, 0.45);
  const uninsured = clamp(params.uninsuredDepositPct / 100, 0.05, 0.98);
  const runSpeed = clamp(params.digitalRunSpeed, 1, 5);
  const fireSale = clamp(params.fireSaleDiscountPct / 100, 0.02, 0.65);
  const lps = clamp(params.depositInsuranceCoveragePct / 100, 0, 1);
  const lolr = clamp(params.lolrFacilityPct / 100, 0, 0.65);
  const mult = clamp(params.creditRealMultiplier, 0.3, 1.8);

  // 1. Mark-to-market unrealized duration loss on long-term bonds/loans
  // Higher LCR shifts portfolio toward short-term liquid bills (lower duration risk)
  const longAssetShare = clamp(1 - 0.45 * clamp(lcr, 0, 1.2), 0.35, 0.92);
  const avgDuration = 3.8 * longAssetShare;
  const mtmLossPctAssets = round1(
    clamp((rateBps / 100) * avgDuration * 0.62, 0, 26)
  );
  const effectiveCarPct = round1(clamp(car - mtmLossPctAssets * 1.15, -12, 35));

  // Liquid cash pool directly available before fire-sales or LoLR (as % of total deposits)
  const cashPoolFrac = clamp(0.10 + 0.34 * lcr, 0.10, 0.68);
  // Central bank LoLR absorbs part of forced liquidation at lower haircut
  const lolrBufferFrac = lolr * (1 - 0.25 * fireSale);
  const totalNonFireSaleLiquidity = cashPoolFrac + lolrBufferFrac;

  // Long-term asset gross return R (e.g. 1.28) adjusted downward if capital is eroded
  const solvencyDrag = effectiveCarPct < 8 ? (8 - effectiveCarPct) * 0.015 : 0;
  const longReturn = clamp(1.26 - solvencyDrag - 0.008 * (rateBps / 100), 0.85, 1.32);

  // Early withdrawal promised contract c1 (e.g. 1.04)
  // Deposit insurance guarantees up to LPS coverage for insured share, lowering incentive to panic
  const effectiveRunExposure = uninsured * (1 - 0.72 * lps) + (1 - uninsured) * (1 - lps) * 0.55;

  const payoffCurve: PayoffCurvePoint[] = [];
  let tippingThresholdPct = 100;
  let crossedTipping = false;

  for (let wPct = 5; wPct <= 95; wPct += 5) {
    const f = wPct / 100;
    // Required cash at t=1 weighted by effective run exposure
    const cashNeeded = f;
    const shortfall = Math.max(0, cashNeeded - totalNonFireSaleLiquidity);
    // Fire-sale amplifies asset liquidation: to raise 1 unit of cash requires 1 / (1 - fireSale) of assets
    const fireSaleAssetsLiquidated = shortfall / Math.max(0.2, 1 - fireSale);
    const forcedLiquidationPct = round1(clamp(fireSaleAssetsLiquidated * 100, 0, 100));

    // Remaining assets for t=2 patient depositors
    const assetsUsedTotal = Math.min(1, cashNeeded - lolrBufferFrac * 0.5) + fireSaleAssetsLiquidated * fireSale;
    const remainingLongAssets = Math.max(0, 1 - assetsUsedTotal * (0.78 + 0.22 * effectiveRunExposure));
    const remainingDepositors = Math.max(0.05, 1 - f);

    // Patient payoff c2(f) rises modestly with deposit insurance backstop and declines sharply under fire-sales
    const rawC2 = (remainingLongAssets * longReturn) / remainingDepositors;
    const safetyNetFloor = lps * (1 - uninsured * 0.4) * 0.98;
    const patientPayoffC2 = round2(clamp(Math.max(rawC2, safetyNetFloor), 0.05, 1.45));

    // Early payoff c1(f) stays ~1.04 while liquid/LoLR holds, then drops pro-rata if bank runs out of liquidizable assets
    const maxPayableEarly =
      cashPoolFrac + lolrBufferFrac + Math.max(0, (1 - cashPoolFrac) * (1 - fireSale));
    const earlyPayoffC1 = round2(
      f <= maxPayableEarly
        ? 1.03
        : clamp(1.03 * (maxPayableEarly / f), 0.15, 1.03)
    );

    const waitAdvantage = round2(patientPayoffC2 - earlyPayoffC1);

    if (!crossedTipping && wPct >= lambda * 100 && waitAdvantage < 0) {
      tippingThresholdPct = wPct;
      crossedTipping = true;
    }

    payoffCurve.push({
      withdrawalPct: wPct,
      earlyPayoffC1,
      patientPayoffC2,
      waitAdvantage,
      forcedLiquidationPct,
    });
  }

  // Adjust tipping sensitivity for digital run speed & uninsured concentration
  const speedPenalty = (runSpeed - 1) * 5.5 * effectiveRunExposure;
  tippingThresholdPct = round1(clamp(tippingThresholdPct - speedPenalty, 8, 100));

  const dualEquilibriumExists = tippingThresholdPct < 95 && tippingThresholdPct > lambda * 100;

  // Fragility score (0-100)
  const carStress = Math.max(0, 14 - effectiveCarPct) * 3.0;
  const marketLossStress = mtmLossPctAssets * 1.45 + fireSale * 18;
  const runRisk = (100 - tippingThresholdPct) * 0.65;
  const uninsuredExposure = uninsured * (1 - 0.65 * lps) * 34;
  const fragilityScore = round1(
    clamp(
      runRisk + carStress + marketLossStress + uninsuredExposure + speedPenalty * 0.6 - lolr * 14,
      4,
      99
    )
  );

  let stabilityStatus: BankStabilityStatus;
  if (fragilityScore >= 72 || effectiveCarPct <= 2 || tippingThresholdPct <= 26) {
    stabilityStatus = "Bank Run Kritis";
  } else if (fragilityScore >= 52 || tippingThresholdPct <= 48) {
    stabilityStatus = "Stres Likuiditas";
  } else if (fragilityScore >= 32 || dualEquilibriumExists) {
    stabilityStatus = "Rapuh Ganda";
  } else {
    stabilityStatus = "Ekuilibrium Aman";
  }

  // 2. 16-Quarter Liquidity Drain, LoLR Intervention & Credit Crunch Dynamics
  const timeline: CreditCrisisQuarterPoint[] = [];
  let deposits = 100;
  let liquidBuffer = clamp(lcr * 0.85, 10, 130);
  let peakCreditContractionPct = 0;
  let peakGdpImpactPct = 0;

  // Panic intensity scales when tipping threshold is low relative to uninsured deposits & speed
  const panicPressure = clamp(
    (0.85 * effectiveRunExposure * runSpeed) / Math.max(0.25, tippingThresholdPct / 50),
    0.04,
    0.95
  );

  for (let q = 1; q <= QUARTERS; q++) {
    // Outflow peaks in Q1-Q3 then stabilizes if LoLR & LPS restore confidence
    const shockShape = q <= 3 ? 1.0 : Math.exp(-0.34 * (q - 3));
    const quarterlyDrain = panicPressure * 14 * shockShape * (1 - 0.45 * lps);
    deposits = clamp(deposits - quarterlyDrain + (q > 5 ? 1.6 * (0.4 + 0.6 * lps) : 0), 22, 108);

    const lolrDraw =
      quarterlyDrain > liquidBuffer * 0.25
        ? round1(clamp((quarterlyDrain * 1.4) * (lolr / 0.4), 0, 55))
        : 0;

    liquidBuffer = clamp(
      liquidBuffer - quarterlyDrain * 0.9 + lolrDraw * 0.8 + (q > 6 ? 2.5 : 0),
      0,
      135
    );

    // Credit supply contracts when deposits drain, CAR drops below 10%, or fire-sales bite
    const capitalCrunch = Math.max(0, 10 - effectiveCarPct) * 0.75;
    const depositShrink = Math.max(0, 100 - deposits) * 0.34;
    const creditGrowthPct = round1(
      clamp(
        6.5 - (depositShrink + capitalCrunch + fireSale * 14 * shockShape) * (1 - 0.35 * lolr),
        -24,
        12
      )
    );

    const realGdpImpactPct = round2(
      clamp(Math.min(0, creditGrowthPct - 2.0) * 0.26 * mult, -12, 2)
    );

    if (creditGrowthPct < peakCreditContractionPct) {
      peakCreditContractionPct = creditGrowthPct;
    }
    if (realGdpImpactPct < peakGdpImpactPct) {
      peakGdpImpactPct = realGdpImpactPct;
    }

    timeline.push({
      quarter: q,
      label: `Q${q}`,
      remainingDepositsIdx: round1(deposits),
      liquidBufferIdx: round1(liquidBuffer),
      lolrInjectionIdx: lolrDraw,
      creditGrowthPct,
      realGdpImpactPct,
    });
  }

  const carText =
    mtmLossPctAssets > 4
      ? `Kenaikan suku bunga +${rateBps} bps menggerus nilai obligasi (${mtmLossPctAssets.toFixed(1)}% aset) sehingga CAR efektif turun menjadi ${effectiveCarPct.toFixed(1)}%.`
      : `CAR efektif bertahan kokoh di ${effectiveCarPct.toFixed(1)}% dengan kerugian mark-to-market minimal (${mtmLossPctAssets.toFixed(1)}%).`;

  const eqText =
    tippingThresholdPct >= 90
      ? `Cakupan LPS (${params.depositInsuranceCoveragePct}%) dan likuiditas bank meniadakan ekuilibrium bank run.`
      : `Titik tipping koordinasi berada pada penarikan ${tippingThresholdPct.toFixed(0)}%: melewati ambang ini, diskon fire-sale (${params.fireSaleDiscountPct}%) membuat penarikan dini lebih menguntungkan daripada menunggu.`;

  const narrativeId = `${carText} ${eqText} Puncak kontraksi kredit sektor riil tercatat ${peakCreditContractionPct.toFixed(1)}% (${stabilityStatus}).`;

  return {
    tippingThresholdPct,
    effectiveCarPct,
    mtmLossPctAssets,
    peakCreditContractionPct: round1(peakCreditContractionPct),
    peakGdpImpactPct: round2(peakGdpImpactPct),
    fragilityScore,
    stabilityStatus,
    dualEquilibriumExists,
    payoffCurve,
    timeline,
    narrativeId,
  };
}

/** 2D Sweep 1: Liquidity Ratio (LCR) × Uninsured Deposit Share */
export function buildLcrUninsuredSweep(params: BankRunParams): LcrUninsuredCell[] {
  const lcrs = [20, 45, 75, 100, 125, 150];
  const uninsureds = [15, 30, 50, 70, 85, 95];
  const cells: LcrUninsuredCell[] = [];

  for (const liquidityRatioPct of lcrs) {
    for (const uninsuredDepositPct of uninsureds) {
      const res = runBankRunSimulation({
        ...params,
        liquidityRatioPct,
        uninsuredDepositPct,
      });
      cells.push({
        liquidityRatioPct,
        uninsuredDepositPct,
        tippingThresholdPct: res.tippingThresholdPct,
        fragilityScore: res.fragilityScore,
      });
    }
  }
  return cells;
}

/** 2D Sweep 2: Rate Hike Shock (bps) × Fire-Sale Discount (%) */
export function buildRateFireSaleSweep(params: BankRunParams): RateFireSaleCell[] {
  const rates = [0, 100, 200, 300, 400, 500];
  const discounts = [10, 18, 26, 34, 42, 50];
  const cells: RateFireSaleCell[] = [];

  for (const rateHikeShockBps of rates) {
    for (const fireSaleDiscountPct of discounts) {
      const res = runBankRunSimulation({
        ...params,
        rateHikeShockBps,
        fireSaleDiscountPct,
      });
      cells.push({
        rateHikeShockBps,
        fireSaleDiscountPct,
        effectiveCarPct: res.effectiveCarPct,
        peakCreditContractionPct: res.peakCreditContractionPct,
      });
    }
  }
  return cells;
}

/** 1D Sweep 3: Financial Safety Net (LPS + LoLR credibility, 0–100%) */
export function buildSafetyNetSweep(params: BankRunParams): SafetyNetSweepPoint[] {
  const levels = [0, 15, 30, 45, 60, 75, 90, 100];
  return levels.map((safetyNetCoveragePct) => {
    const res = runBankRunSimulation({
      ...params,
      depositInsuranceCoveragePct: safetyNetCoveragePct,
      lolrFacilityPct: round1((safetyNetCoveragePct / 100) * 55),
    });
    return {
      safetyNetCoveragePct,
      tippingThresholdPct: res.tippingThresholdPct,
      fragilityScore: res.fragilityScore,
      peakCreditContractionPct: res.peakCreditContractionPct,
      effectiveCarPct: res.effectiveCarPct,
    };
  });
}

// LocalStorage Persistence Helpers (max 6 scenarios)
function isValidScenario(item: unknown): item is SavedBankRunScenario {
  if (!item || typeof item !== "object") return false;
  const x = item as Record<string, unknown>;
  return (
    typeof x.id === "string" &&
    typeof x.name === "string" &&
    typeof x.caseId === "string" &&
    x.params !== null &&
    typeof x.params === "object" &&
    typeof x.tippingThresholdPct === "number" &&
    typeof x.effectiveCarPct === "number"
  );
}

export function loadSavedBankRunScenarios(): SavedBankRunScenario[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidScenario).slice(0, MAX_SAVED_SCENARIOS);
  } catch {
    return [];
  }
}

export function saveBankRunScenario(
  name: string,
  cs: BankRunCaseStudy,
  params: BankRunParams,
  result: BankRunResult
): SavedBankRunScenario[] {
  const existing = loadSavedBankRunScenarios();
  const entry: SavedBankRunScenario = {
    id: `bnk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: name.trim(),
    createdAt: new Date().toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }),
    caseId: cs.id,
    episodeLabel: cs.shortLabel,
    params: { ...params },
    tippingThresholdPct: result.tippingThresholdPct,
    effectiveCarPct: result.effectiveCarPct,
    peakCreditContractionPct: result.peakCreditContractionPct,
    fragilityScore: result.fragilityScore,
    stabilityStatus: result.stabilityStatus,
  };
  const next = [entry, ...existing].slice(0, MAX_SAVED_SCENARIOS);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  }
  return next;
}

export function deleteBankRunScenario(id: string): SavedBankRunScenario[] {
  const next = loadSavedBankRunScenarios().filter((s) => s.id !== id);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }
  return next;
}

export function clearBankRunScenarios(): SavedBankRunScenario[] {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  }
  return [];
}
