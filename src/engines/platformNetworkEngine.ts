export type PlatformMarketStructure =
  | "Kompetitif"
  | "Oligopoli"
  | "Tipping"
  | "Monopoli Digital";

export interface PlatformEconomyParams {
  /** Cross-side network strength: buyer base value to sellers (0.2–1.8) */
  alphaBuyerToSeller: number;
  /** Cross-side network strength: seller variety value to buyers (0.2–1.8) */
  betaSellerToBuyer: number;
  /** Switching cost / lock-in friction (0–100 index) */
  switchingCostIndex: number;
  /** Multi-homing rate across buyers & merchants (0–100%) */
  multiHomingPct: number;
  /** Nominal seller commission take-rate (%) */
  takeRatePct: number;
  /** Consumer acquisition / transaction subsidy (% of GMV) */
  consumerSubsidyPct: number;
  /** Marginal digital fulfillment / infra cost (% of GMV) */
  marginalCostPct: number;
  /** Open interoperability mandate (0–100%) */
  interoperabilityPct: number;
  /** Regulatory cap on platform take-rate (5–35%) */
  takeRateCapPct: number;
  /** Challenger B price/subsidy aggressiveness relative to Platform A (0.5–1.5) */
  challengerAggression: number;
}

export interface PlatformCaseStudy {
  id: string;
  ecosystem: string;
  shortLabel: string;
  periodLabel: string;
  categoryTag: string;
  subtitleId: string;
  noteId: string;
  keyLessonId: string;
  defaultParams: PlatformEconomyParams;
}

export interface NetworkCurvePoint {
  adoptionPct: number;
  networkUtilityIndex: number;
  effectiveCostIndex: number;
  netUserValueIndex: number;
}

export interface PlatformPeriodPoint {
  quarter: number;
  label: string;
  shareAPct: number;
  shareBPct: number;
  overlapMultiHomingPct: number;
  hhi: number;
  gmvIndex: number;
  commissionRevenueIndex: number;
  subsidyCostIndex: number;
  operatingProfitIndex: number;
  consumerSurplusIndex: number;
  sellerSurplusIndex: number;
  totalWelfareIndex: number;
}

export interface PlatformEconomyResult {
  effectiveTakeRatePct: number;
  capBinding: boolean;
  /** Critical mass adoption share (%) where network value crosses user cost, or null */
  criticalMassPct: number | null;
  /** Steady-state dominant market share (36-quarter horizon) */
  dominantSharePct: number;
  finalShareAPct: number;
  finalShareBPct: number;
  finalHhi: number;
  marketStructure: PlatformMarketStructure;
  finalProfitIndex: number;
  cumulativeProfitIndex: number;
  finalConsumerSurplus: number;
  finalSellerSurplus: number;
  totalEcosystemSurplus: number;
  networkCurve: NetworkCurvePoint[];
  timeline: PlatformPeriodPoint[];
  narrativeId: string;
}

export interface NetworkMultiHomingCell {
  networkStrength: number;
  multiHomingPct: number;
  dominantSharePct: number;
  hhi: number;
}

export interface TakeRateSwitchingCell {
  takeRatePct: number;
  switchingCostIndex: number;
  profitIndex: number;
  totalWelfareIndex: number;
  sellerSurplusIndex: number;
}

export interface InteropSweepPoint {
  interoperabilityPct: number;
  hhi: number;
  effectiveTakeRatePct: number;
  consumerSurplusIndex: number;
  sellerSurplusIndex: number;
  totalWelfareIndex: number;
  dominantSharePct: number;
}

export interface PlatformPreset {
  id: string;
  label: string;
  description: string;
  params: Partial<PlatformEconomyParams>;
}

export interface SavedPlatformScenario {
  id: string;
  name: string;
  createdAt: string;
  caseId: string;
  ecosystemLabel: string;
  params: PlatformEconomyParams;
  dominantSharePct: number;
  finalHhi: number;
  effectiveTakeRatePct: number;
  finalProfitIndex: number;
  totalEcosystemSurplus: number;
  marketStructure: PlatformMarketStructure;
}

const STORAGE_KEY = "ei_platform_network_scenarios_v1";
const MAX_SAVED_SCENARIOS = 6;
const QUARTERS = 36;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

function round2(v: number): number {
  return Math.round(v * 100) / 100;
}

export const PLATFORM_CASE_STUDIES: PlatformCaseStudy[] = [
  {
    id: "id_ecommerce",
    ecosystem: "E-Commerce Indonesia (Tokopedia · Shopee · TikTok Shop)",
    shortLabel: "E-Commerce RI",
    periodLabel: "2018–2026",
    categoryTag: "Kasus RI · Pasar Dua Sisi",
    subtitleId:
      "Persaingan subsidi gratis ongkir/voucher, multi-homing penjual UMKM tinggi, dan tren kenaikan take-rate.",
    noteId:
      "Di Indonesia, penjual UMKM cenderung melakukan multi-homing lintas marketplace sehingga memperlambat penguncian monopoli tunggal meskipun efek jaringan lintas sisi kuat. Penurunan subsidi setelah 2023 mendorong kenaikan take-rate komisi menuju 6–12%.",
    keyLessonId:
      "Multi-homing merchant menjaga persaingan dua-tiga besar tetap hidup meski pembakaran subsidi awal menciptakan massa kritis cepat.",
    defaultParams: {
      alphaBuyerToSeller: 1.15,
      betaSellerToBuyer: 1.05,
      switchingCostIndex: 32,
      multiHomingPct: 62,
      takeRatePct: 9.5,
      consumerSubsidyPct: 4.0,
      marginalCostPct: 2.8,
      interoperabilityPct: 25,
      takeRateCapPct: 25,
      challengerAggression: 1.15,
    },
  },
  {
    id: "id_superapp",
    ecosystem: "Super-App Mobilitas & Pesan-Antar RI (GoTo vs Grab)",
    shortLabel: "Super-App RI",
    periodLabel: "2017–2026",
    categoryTag: "Kasus RI · Jaringan Hiper-Lokal",
    subtitleId:
      "Efek jaringan spasial (kepadatan pengemudi & waktu tunggu) berpadu dengan subsidi insentif dua sisi.",
    noteId:
      "Berbeda dengan e-commerce nasional, layanan ride-hailing dan pesan-antar memiliki efek jaringan lokal yang sangat sensitif terhadap likuiditas armada di tiap kota. Konsolidasi mendorong pengurangan subsidi dan optimalisasi komisi.",
    keyLessonId:
      "Efek jaringan spasial mempercepat tipping di tingkat kota, namun multi-homing pengemudi tetap membatasi kekuatan monopoli murni.",
    defaultParams: {
      alphaBuyerToSeller: 1.35,
      betaSellerToBuyer: 1.25,
      switchingCostIndex: 44,
      multiHomingPct: 46,
      takeRatePct: 18.0,
      consumerSubsidyPct: 5.5,
      marginalCostPct: 4.5,
      interoperabilityPct: 15,
      takeRateCapPct: 25,
      challengerAggression: 1.05,
    },
  },
  {
    id: "id_qris",
    ecosystem: "Rel Pembayaran Terbuka (QRIS Indonesia & UPI India)",
    shortLabel: "QRIS / UPI",
    periodLabel: "2019–2026",
    categoryTag: "Kasus RI & India · Interoperabilitas",
    subtitleId:
      "Standar terbuka antar-dompet memutus lock-in tertutup sambil memaksimalkan efek jaringan nasional.",
    noteId:
      "QRIS Bank Indonesia dan UPI di India membuktikan bahwa infrastruktur pembayaran publik yang interoperabel memungkinkan merchant menerima pembayaran dari dompet mana pun. Hasilnya adalah HHI lebih sehat, take-rate MDR rendah (~0,3–0,7%), dan lonjakan surplus ekonomi mikro.",
    keyLessonId:
      "Interoperabilitas terbuka mendemokratisasi efek jaringan: nilai ekosistem membesar untuk seluruh pemain tanpa melahirkan rente gatekeeper.",
    defaultParams: {
      alphaBuyerToSeller: 1.4,
      betaSellerToBuyer: 1.35,
      switchingCostIndex: 12,
      multiHomingPct: 82,
      takeRatePct: 2.0,
      consumerSubsidyPct: 1.0,
      marginalCostPct: 0.6,
      interoperabilityPct: 92,
      takeRateCapPct: 10,
      challengerAggression: 1.05,
    },
  },
  {
    id: "us_amazon",
    ecosystem: "Amazon Marketplace (AS & Global)",
    shortLabel: "Amazon",
    periodLabel: "2015–2026",
    categoryTag: "Benchmark Global · Ekosistem Terpadu",
    subtitleId:
      "Integrasi Prime, logistik FBA, dan skala pembeli menciptakan massa kritis dengan biaya perpindahan tinggi.",
    noteId:
      "Efek jaringan lintas sisi diperkuat oleh keanggotaan berlangganan dan integrasi logistik sehingga pembeli cenderung single-homing. Kombinasi komisi referral dan layanan pemenuhan menghasilkan take-rate efektif tinggi.",
    keyLessonId:
      "Menggabungkan efek jaringan dengan infrastruktur logistik dan langganan menggeser pasar menuju dominasi tinggi dan margin komisi besar.",
    defaultParams: {
      alphaBuyerToSeller: 1.5,
      betaSellerToBuyer: 1.35,
      switchingCostIndex: 74,
      multiHomingPct: 26,
      takeRatePct: 20.0,
      consumerSubsidyPct: 2.5,
      marginalCostPct: 5.5,
      interoperabilityPct: 10,
      takeRateCapPct: 35,
      challengerAggression: 0.78,
    },
  },
  {
    id: "global_appstore",
    ecosystem: "Ekosistem Aplikasi Tertutup (Apple App Store)",
    shortLabel: "App Store",
    periodLabel: "2012–2026",
    categoryTag: "Benchmark Global · Gatekeeper Tertutup",
    subtitleId:
      "Single-homing pengguna perangkat, take-rate standar hingga 30%, dan biaya perpindahan sistem operasi tinggi.",
    noteId:
      "Karena pengguna jarang berpindah perangkat keras secara bersamaan dan distribusi aplikasi terkunci dalam satu toko resmi, pengembang tidak memiliki jalur alternatif untuk menjangkau basis konsumen tersebut tanpa membayar komisi platform.",
    keyLessonId:
      "Saat multi-homing sisi konsumen mendekati nol dan interoperabilitas tertutup, platform mampu mempertahankan take-rate tinggi dengan HHI monopoli.",
    defaultParams: {
      alphaBuyerToSeller: 1.55,
      betaSellerToBuyer: 1.4,
      switchingCostIndex: 88,
      multiHomingPct: 12,
      takeRatePct: 28.0,
      consumerSubsidyPct: 0.5,
      marginalCostPct: 3.0,
      interoperabilityPct: 5,
      takeRateCapPct: 35,
      challengerAggression: 0.72,
    },
  },
  {
    id: "eu_dma",
    ecosystem: "Uni Eropa — Digital Markets Act (DMA)",
    shortLabel: "EU DMA",
    periodLabel: "2024–2026",
    categoryTag: "Benchmark Global · Regulasi Pro-Kompetisi",
    subtitleId:
      "Mandat interoperabilitas pesan/pembayaran, larangan self-preferencing, dan hak sideloading.",
    noteId:
      "Regulasi DMA memaksa platform gatekeeper membuka antarmuka pihak ketiga dan menghapus aturan anti-steering, menurunkan biaya perpindahan serta membuka kembali ruang koeksistensi bagi penantang.",
    keyLessonId:
      "Kombinasi mandat interoperabilitas dan pembatasan lock-in menurunkan konsentrasi pasar sekaligus meningkatkan surplus penjual dan konsumen.",
    defaultParams: {
      alphaBuyerToSeller: 1.35,
      betaSellerToBuyer: 1.25,
      switchingCostIndex: 28,
      multiHomingPct: 68,
      takeRatePct: 15.0,
      consumerSubsidyPct: 1.5,
      marginalCostPct: 3.0,
      interoperabilityPct: 78,
      takeRateCapPct: 15,
      challengerAggression: 1.05,
    },
  },
];

export const DEFAULT_PLATFORM_PARAMS: PlatformEconomyParams = {
  ...PLATFORM_CASE_STUDIES[0].defaultParams,
};

export const PLATFORM_PRESETS: PlatformPreset[] = [
  {
    id: "blitzscaling",
    label: "Perang Subsidi (Blitzscaling)",
    description: "Subsidi konsumen agresif 9% demi mengejar critical mass cepat.",
    params: {
      consumerSubsidyPct: 9.0,
      takeRatePct: 7.0,
      multiHomingPct: 38,
      interoperabilityPct: 15,
    },
  },
  {
    id: "winner_take_all",
    label: "Monopoli Tertutup (Tipping)",
    description: "Efek jaringan kuat, switching cost 85, multi-homing rendah.",
    params: {
      alphaBuyerToSeller: 1.6,
      betaSellerToBuyer: 1.45,
      switchingCostIndex: 85,
      multiHomingPct: 14,
      takeRatePct: 26.0,
      consumerSubsidyPct: 1.0,
      interoperabilityPct: 8,
      takeRateCapPct: 35,
    },
  },
  {
    id: "open_interop",
    label: "Mandat Interoperabilitas",
    description: "Standar terbuka 85% & batas take-rate 12% ala QRIS / EU DMA.",
    params: {
      interoperabilityPct: 85,
      multiHomingPct: 76,
      switchingCostIndex: 20,
      takeRateCapPct: 12,
    },
  },
  {
    id: "harvest_phase",
    label: "Fase Monetisasi (Profit)",
    description: "Memangkas subsidi ke 1% dan menaikkan komisi penjual ke 16%.",
    params: {
      consumerSubsidyPct: 1.0,
      takeRatePct: 16.0,
      challengerAggression: 0.9,
    },
  },
];

export function runPlatformNetworkSimulation(
  params: PlatformEconomyParams
): PlatformEconomyResult {
  const effectiveTakeRatePct = Math.min(params.takeRatePct, params.takeRateCapPct);
  const capBinding = params.takeRatePct > params.takeRateCapPct;
  const networkCombo = (params.alphaBuyerToSeller + params.betaSellerToBuyer) / 2;

  // 1. S-curve network utility vs effective adoption cost (0% -> 100%)
  const networkCurve: NetworkCurvePoint[] = [];
  let criticalMassPct: number | null = null;
  let prevDiff = -Infinity;

  const baseAdoptionCost =
    22 +
    0.45 * effectiveTakeRatePct -
    1.15 * params.consumerSubsidyPct +
    0.16 * params.switchingCostIndex -
    0.14 * params.interoperabilityPct;

  for (let a = 0; a <= 100; a += 5) {
    const x = a / 100;
    // Metcalfe-Rochet-Tirole concave-then-accelerating network utility
    const networkUtilityIndex =
      100 *
      networkCombo *
      (0.55 * Math.pow(x, 1.35) + 0.45 * (1 / (1 + Math.exp(-9 * (x - 0.36))) - 1 / (1 + Math.exp(3.24))));
    const effectiveCostIndex = Math.max(
      4,
      baseAdoptionCost + 18 * Math.pow(x, 2.2) - 4 * (params.interoperabilityPct / 100) * x
    );
    const netUserValueIndex = networkUtilityIndex - effectiveCostIndex;

    if (a > 0 && criticalMassPct === null && prevDiff <= 0 && netUserValueIndex > 0) {
      criticalMassPct = a;
    }
    prevDiff = netUserValueIndex;

    networkCurve.push({
      adoptionPct: a,
      networkUtilityIndex: round1(networkUtilityIndex),
      effectiveCostIndex: round1(effectiveCostIndex),
      netUserValueIndex: round1(netUserValueIndex),
    });
  }

  // 2. Dynamic 36-quarter competition between Platform A & Challenger B
  const timeline: PlatformPeriodPoint[] = [];
  // Initial slight advantage for Platform A
  let shareA = 54;
  let shareB = 46;

  // Lock-in / tipping tendency grows with networkCombo & switchingCost, dampened by multi-homing & interoperability
  const lockInFactor = clamp(
    0.55 * networkCombo +
      0.011 * params.switchingCostIndex -
      0.011 * params.multiHomingPct -
      0.012 * params.interoperabilityPct,
    -0.5,
    1.85
  );

  // Subsidy & pricing attraction relative to Challenger B
  const priceAdvantageA =
    (params.consumerSubsidyPct * 1.15 - effectiveTakeRatePct * 0.42) -
    (params.challengerAggression * 3.8 - 4.0);

  let cumulativeProfitIndex = 0;

  for (let q = 1; q <= QUARTERS; q++) {
    // Subsidy tapers gradually in later mature quarters (blitzscaling -> harvest curve)
    const subsidyTaper = q <= 12 ? 1.0 : Math.max(0.45, 1.0 - (q - 12) * 0.022);
    const activeSubsidyPct = params.consumerSubsidyPct * subsidyTaper;

    // Interoperability reduces platform-exclusive scale advantage by sharing network benefits across A & B
    const interopW = clamp(params.interoperabilityPct / 100, 0, 1);
    const effectiveShareA = shareA * (1 - 0.72 * interopW) + 50 * (0.72 * interopW);
    const effectiveShareB = shareB * (1 - 0.72 * interopW) + 50 * (0.72 * interopW);

    const utilityA =
      2.6 * networkCombo * (effectiveShareA / 100) +
      0.06 * activeSubsidyPct -
      0.032 * effectiveTakeRatePct +
      0.008 * params.switchingCostIndex * ((shareA - 50) / 50);

    const utilityB =
      2.6 * networkCombo * (effectiveShareB / 100) +
      0.055 * (params.challengerAggression * 3.6) -
      0.028 * Math.max(4, effectiveTakeRatePct * (1.08 - 0.14 * params.challengerAggression));

    // Tipping sensitivity controls logit temperature
    const betaChoice = clamp(1.1 + 1.45 * lockInFactor, 0.45, 4.6);
    const expA = Math.exp(clamp(betaChoice * utilityA + 0.012 * priceAdvantageA, -12, 12));
    const expB = Math.exp(clamp(betaChoice * utilityB, -12, 12));
    const targetShareA = (expA / (expA + expB)) * 100;

    // Inertia reflects switching costs slowing quarter-to-quarter adjustment
    const adjustmentSpeed = clamp(0.24 - 0.0014 * params.switchingCostIndex, 0.07, 0.25);
    shareA = clamp(shareA + adjustmentSpeed * (targetShareA - shareA), 3, 97);
    shareB = 100 - shareA;

    const dominant = Math.max(shareA, shareB);
    const minor = Math.min(shareA, shareB);

    // Multi-homing overlap shares users across both platforms (reducing effective HHI concentration)
    const overlapMultiHomingPct = round1(
      clamp((params.multiHomingPct / 100) * minor * 1.45 + interopW * minor * 0.45, 0, 65)
    );

    // Effective unique single-homed HHI (0 to 10,000)
    const effA = clamp(shareA - overlapMultiHomingPct * 0.42, 2, 100);
    const effB = clamp(shareB - overlapMultiHomingPct * 0.42, 2, 100);
    const normSum = effA + effB;
    const hhi = Math.round(
      Math.pow((effA / normSum) * 100, 2) + Math.pow((effB / normSum) * 100, 2)
    );

    // GMV index expands with network effect, interoperability, and subsidies, contracts under high take-rate
    const gmvIndex = clamp(
      70 +
        42 * networkCombo * (0.4 + 0.6 * (dominant / 100) + 0.35 * interopW) +
        2.1 * activeSubsidyPct -
        1.25 * Math.max(0, effectiveTakeRatePct - 8),
      25,
      240
    );

    const commissionRevenueIndex = (effectiveTakeRatePct / 100) * gmvIndex;
    const subsidyCostIndex = (activeSubsidyPct / 100) * gmvIndex;
    const fulfillmentCostIndex = (params.marginalCostPct / 100) * gmvIndex;
    const operatingProfitIndex =
      commissionRevenueIndex - subsidyCostIndex - fulfillmentCostIndex;
    cumulativeProfitIndex += operatingProfitIndex;

    // Welfare decomposition (index units)
    const networkExternalValue = 0.38 * networkCombo * gmvIndex * (0.75 + 0.3 * interopW);
    const consumerSurplusIndex = Math.max(
      5,
      networkExternalValue * 0.56 + subsidyCostIndex * 0.85 - 0.14 * params.switchingCostIndex
    );
    const sellerSurplusIndex = Math.max(
      5,
      networkExternalValue * 0.48 +
        0.16 * gmvIndex -
        commissionRevenueIndex * 0.88 +
        0.12 * params.multiHomingPct
    );
    const totalWelfareIndex =
      consumerSurplusIndex + sellerSurplusIndex + Math.max(-25, operatingProfitIndex);

    timeline.push({
      quarter: q,
      label: `Q${q}`,
      shareAPct: round1(shareA),
      shareBPct: round1(shareB),
      overlapMultiHomingPct,
      hhi,
      gmvIndex: round1(gmvIndex),
      commissionRevenueIndex: round2(commissionRevenueIndex),
      subsidyCostIndex: round2(subsidyCostIndex),
      operatingProfitIndex: round2(operatingProfitIndex),
      consumerSurplusIndex: round1(consumerSurplusIndex),
      sellerSurplusIndex: round1(sellerSurplusIndex),
      totalWelfareIndex: round1(totalWelfareIndex),
    });
  }

  const last = timeline[timeline.length - 1];
  const dominantSharePct = round1(Math.max(last.shareAPct, last.shareBPct));

  let marketStructure: PlatformMarketStructure;
  if (dominantSharePct >= 82 || last.hhi >= 7200) {
    marketStructure = "Monopoli Digital";
  } else if (dominantSharePct >= 66 || last.hhi >= 5800) {
    marketStructure = "Tipping";
  } else if (dominantSharePct >= 56 || last.hhi >= 5150) {
    marketStructure = "Oligopoli";
  } else {
    marketStructure = "Kompetitif";
  }

  const capText = capBinding
    ? `Batas regulasi menahan take-rate dari ${params.takeRatePct.toFixed(1)}% menjadi ${effectiveTakeRatePct.toFixed(1)}%, membatasi ekstraksi komisi.`
    : `Take-rate efektif berjalan pada ${effectiveTakeRatePct.toFixed(1)}%.`;

  const critText = criticalMassPct
    ? `Massa kritis tercapai di adopsi ~${criticalMassPct}% sebelum umpan balik jaringan mempercepat pertumbuhan.`
    : `Nilai jaringan langsung melampaui biaya adopsi awal atau membutuhkan dorongan subsidi tambahan.`;

  const structReason =
    marketStructure === "Monopoli Digital" || marketStructure === "Tipping"
      ? `Kombinasi efek jaringan kuat dan lock-in mendorong konsolidasi menuju dominasi ${dominantSharePct.toFixed(1)}% (HHI ${last.hhi}).`
      : `Multi-homing (${params.multiHomingPct}%) dan interoperabilitas (${params.interoperabilityPct}%) menjaga pasar tetap terbagi (${last.shareAPct.toFixed(1)}% vs ${last.shareBPct.toFixed(1)}%, HHI ${last.hhi}).`;

  const narrativeId = `${critText} ${structReason} ${capText}`;

  return {
    effectiveTakeRatePct: round1(effectiveTakeRatePct),
    capBinding,
    criticalMassPct,
    dominantSharePct,
    finalShareAPct: last.shareAPct,
    finalShareBPct: last.shareBPct,
    finalHhi: last.hhi,
    marketStructure,
    finalProfitIndex: last.operatingProfitIndex,
    cumulativeProfitIndex: round1(cumulativeProfitIndex),
    finalConsumerSurplus: last.consumerSurplusIndex,
    finalSellerSurplus: last.sellerSurplusIndex,
    totalEcosystemSurplus: last.totalWelfareIndex,
    networkCurve,
    timeline,
    narrativeId,
  };
}

/** 2D Sweep 1: Cross-Side Network Strength × Multi-Homing Rate */
export function buildNetworkMultiHomingSweep(
  params: PlatformEconomyParams
): NetworkMultiHomingCell[] {
  const strengths = [0.4, 0.7, 1.0, 1.25, 1.5, 1.75];
  const multiHomings = [10, 25, 40, 55, 70, 85];
  const cells: NetworkMultiHomingCell[] = [];

  for (const strength of strengths) {
    for (const multiHomingPct of multiHomings) {
      const res = runPlatformNetworkSimulation({
        ...params,
        alphaBuyerToSeller: strength,
        betaSellerToBuyer: clamp(strength - 0.1, 0.2, 1.8),
        multiHomingPct,
      });
      cells.push({
        networkStrength: strength,
        multiHomingPct,
        dominantSharePct: res.dominantSharePct,
        hhi: res.finalHhi,
      });
    }
  }
  return cells;
}

/** 2D Sweep 2: Nominal Take-Rate × Switching Cost Index */
export function buildTakeRateSwitchingSweep(
  params: PlatformEconomyParams
): TakeRateSwitchingCell[] {
  const takeRates = [3, 8, 13, 18, 24, 30];
  const switchingCosts = [10, 25, 45, 65, 80, 95];
  const cells: TakeRateSwitchingCell[] = [];

  for (const takeRatePct of takeRates) {
    for (const switchingCostIndex of switchingCosts) {
      const res = runPlatformNetworkSimulation({
        ...params,
        takeRatePct,
        takeRateCapPct: Math.max(params.takeRateCapPct, takeRatePct),
        switchingCostIndex,
      });
      cells.push({
        takeRatePct,
        switchingCostIndex,
        profitIndex: res.finalProfitIndex,
        totalWelfareIndex: res.totalEcosystemSurplus,
        sellerSurplusIndex: res.finalSellerSurplus,
      });
    }
  }
  return cells;
}

/** 1D Sweep 3: Interoperability Regulation (0–100%) */
export function buildInteroperabilitySweep(
  params: PlatformEconomyParams
): InteropSweepPoint[] {
  const levels = [0, 15, 30, 45, 60, 75, 90, 100];
  return levels.map((interoperabilityPct) => {
    const res = runPlatformNetworkSimulation({
      ...params,
      interoperabilityPct,
    });
    return {
      interoperabilityPct,
      hhi: res.finalHhi,
      effectiveTakeRatePct: res.effectiveTakeRatePct,
      consumerSurplusIndex: res.finalConsumerSurplus,
      sellerSurplusIndex: res.finalSellerSurplus,
      totalWelfareIndex: res.totalEcosystemSurplus,
      dominantSharePct: res.dominantSharePct,
    };
  });
}

function isValidScenario(item: unknown): item is SavedPlatformScenario {
  if (!item || typeof item !== "object") return false;
  const x = item as Record<string, unknown>;
  return (
    typeof x.id === "string" &&
    typeof x.name === "string" &&
    typeof x.caseId === "string" &&
    x.params !== null &&
    typeof x.params === "object" &&
    typeof x.dominantSharePct === "number" &&
    typeof x.finalHhi === "number"
  );
}

export function loadSavedPlatformScenarios(): SavedPlatformScenario[] {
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

export function savePlatformScenario(
  name: string,
  cs: PlatformCaseStudy,
  params: PlatformEconomyParams,
  result: PlatformEconomyResult
): SavedPlatformScenario[] {
  const existing = loadSavedPlatformScenarios();
  const entry: SavedPlatformScenario = {
    id: `plt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: name.trim(),
    createdAt: new Date().toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }),
    caseId: cs.id,
    ecosystemLabel: cs.shortLabel,
    params: { ...params },
    dominantSharePct: result.dominantSharePct,
    finalHhi: result.finalHhi,
    effectiveTakeRatePct: result.effectiveTakeRatePct,
    finalProfitIndex: result.finalProfitIndex,
    totalEcosystemSurplus: result.totalEcosystemSurplus,
    marketStructure: result.marketStructure,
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

export function deletePlatformScenario(id: string): SavedPlatformScenario[] {
  const next = loadSavedPlatformScenarios().filter((s) => s.id !== id);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }
  return next;
}

export function clearPlatformScenarios(): SavedPlatformScenario[] {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  }
  return [];
}
