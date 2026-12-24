export type PricingRegime =
  | "competitive"
  | "uniform"
  | "first_degree"
  | "second_degree"
  | "third_degree";

export interface MonopolyPricingParams {
  pricingRegime: PricingRegime;
  marginalCostKIdr: number; // 10 - 110 rb Rp/unit (MC konstan)
  fixedCostMIdr: number; // 0 - 1800 jt Rp (FC)
  segAInterceptKIdr: number; // 120 - 260 rb Rp (Segmen A: inelastis / bisnis)
  segAElasticityIdx: number; // 15 - 80 poin (makin rendah makin inelastis)
  segBInterceptKIdr: number; // 70 - 200 rb Rp (Segmen B: elastis / pelajar)
  segBElasticityIdx: number; // 25 - 95 poin (makin tinggi makin elastis)
  blockTiersSpreadIdx: number; // 20 - 90 poin ketajaman blok Derajat 2
  arbitrageLeakagePct: number; // 0 - 60 % kebocoran resale antar segmen Derajat 3
  regulationCapKIdr: number; // 0 = nonaktif; 20..220 rb Rp batas harga regulator
}

export interface RegimeMetrics {
  regime: PricingRegime;
  label: string;
  shortLabel: string;
  totalOutputKUnits: number;
  avgPriceKIdr: number;
  revenueMIdr: number;
  profitMIdr: number;
  operatingSurplusMIdr: number; // PS = TR - TVC
  consumerSurplusMIdr: number;
  deadweightLossMIdr: number;
  totalSurplusMIdr: number; // CS + PS
  lernerIndex: number; // (P_avg - MC) / P_avg
  captureSharePct: number; // PS / TS_comp * 100
}

export interface BlockTierRow {
  tier: string;
  qRangeLabel: string;
  qStart: number;
  qEnd: number;
  qtyKUnits: number;
  priceKIdr: number;
  revenueMIdr: number;
}

export interface SegmentOutcome {
  segmentId: "A" | "B";
  label: string;
  interceptKIdr: number;
  slope: number;
  priceKIdr: number;
  outputKUnits: number;
  elasticityAbs: number;
  lernerIndex: number;
  revenueMIdr: number;
  consumerSurplusMIdr: number;
  operatingProfitMIdr: number;
  deadweightLossMIdr: number;
}

export interface AggregateCurvePoint {
  q: number;
  demandAggKIdr: number;
  mrApproxKIdr: number | null;
  mcKIdr: number;
  segADemandKIdr: number;
  segBDemandKIdr: number;
}

export interface MonopolyPricingResult {
  activeRegime: PricingRegime;
  active: RegimeMetrics;
  competitive: RegimeMetrics;
  uniform: RegimeMetrics;
  allRegimes: RegimeMetrics[];
  segA: SegmentOutcome;
  segB: SegmentOutcome;
  blocks: BlockTierRow[];
  priceGapABKIdr: number;
  qMaxPlot: number;
  pMaxPlot: number;
  curves: AggregateCurvePoint[];
  policySummary: string;
}

export interface MonopolyCaseStudy {
  id: string;
  shortLabel: string;
  episode: string;
  categoryTag: "Pasar Indonesia" | "Ilustrasi Teori Klasik";
  period: string;
  contextSummary: string;
  structuralLesson: string;
  defaultParams: MonopolyPricingParams;
}

export interface MonopolyPreset {
  id: string;
  label: string;
  description: string;
  params: MonopolyPricingParams;
}

export interface SavedMonopolyScenario {
  id: string;
  name: string;
  caseId: string;
  caseLabel: string;
  params: MonopolyPricingParams;
  activeRegimeLabel: string;
  profitMIdr: number;
  consumerSurplusMIdr: number;
  deadweightLossMIdr: number;
  lernerIndex: number;
  createdAt: string;
}

export interface McMarkupSweepPoint {
  marginalCostKIdr: number;
  uniformPriceKIdr: number;
  activeProfitMIdr: number;
  uniformLernerIndex: number;
}

export interface ArbitrageSweepPoint {
  arbitrageLeakagePct: number;
  profitThirdDegreeMIdr: number;
  priceGapABKIdr: number;
  dwlThirdDegreeMIdr: number;
}

const STORAGE_MONOPOLY_KEY = "ei_monopoly_pricing_scenarios_v1";

export const REGIME_LABELS: Record<PricingRegime, { full: string; short: string }> = {
  competitive: { full: "Persaingan Sempurna (P = MC)", short: "Kompetitif" },
  uniform: { full: "Monopoli Harga Tunggal (MR = MC)", short: "Tunggal" },
  first_degree: { full: "Diskriminasi Derajat 1 (Sempurna)", short: "Derajat 1" },
  second_degree: { full: "Diskriminasi Derajat 2 (Harga Blok)", short: "Derajat 2" },
  third_degree: { full: "Diskriminasi Derajat 3 (Segmentasi)", short: "Derajat 3" },
};

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

function round2(v: number): number {
  return Math.round(v * 100) / 100;
}

function slopeFromIdx(idx: number): number {
  // Higher elasticity idx => flatter slope (smaller b)
  const norm = clamp(idx, 15, 95);
  return round2(2.6 - (norm / 100) * 2.15);
}

export const DEFAULT_MONOPOLY_PARAMS: MonopolyPricingParams = {
  pricingRegime: "third_degree",
  marginalCostKIdr: 36,
  fixedCostMIdr: 450,
  segAInterceptKIdr: 210,
  segAElasticityIdx: 28,
  segBInterceptKIdr: 138,
  segBElasticityIdx: 72,
  blockTiersSpreadIdx: 62,
  arbitrageLeakagePct: 0,
  regulationCapKIdr: 0,
};

export const MONOPOLY_PRESETS: MonopolyPreset[] = [
  {
    id: "classic_uniform_monopoly",
    label: "Monopoli Harga Tunggal (MR = MC)",
    description:
      "Satu harga untuk seluruh pembeli di atas biaya marjinal. Menghasilkan markup besar, indeks Lerner positif, dan deadweight loss signifikan.",
    params: {
      ...DEFAULT_MONOPOLY_PARAMS,
      pricingRegime: "uniform",
      arbitrageLeakagePct: 0,
      regulationCapKIdr: 0,
    },
  },
  {
    id: "perfect_first_degree",
    label: "Derajat 1 — Diskriminasi Sempurna",
    description:
      "Monopolis menetapkan harga tepat sesuai kemauan bayar tiap pembeli. Volume mencapai titik kompetitif (DWL = 0), namun 100% surplus diambil produsen.",
    params: {
      ...DEFAULT_MONOPOLY_PARAMS,
      pricingRegime: "first_degree",
      arbitrageLeakagePct: 0,
      regulationCapKIdr: 0,
    },
  },
  {
    id: "tier_second_degree",
    label: "Derajat 2 — Harga Blok / Volume",
    description:
      "Tiga blok volume bertarif menurun menarik pembeli bernilai rendah tanpa menurunkan harga blok pertama bagi pembeli bernilai tinggi.",
    params: {
      ...DEFAULT_MONOPOLY_PARAMS,
      pricingRegime: "second_degree",
      blockTiersSpreadIdx: 70,
      regulationCapKIdr: 0,
    },
  },
  {
    id: "segmented_third_degree",
    label: "Derajat 3 — Segmentasi Pasar",
    description:
      "Segmen A (inelastis) dikenai tarif jauh lebih tinggi daripada Segmen B (elastis) sesuai aturan elastisitas terbalik Lerner.",
    params: {
      ...DEFAULT_MONOPOLY_PARAMS,
      pricingRegime: "third_degree",
      segAInterceptKIdr: 220,
      segAElasticityIdx: 24,
      segBInterceptKIdr: 135,
      segBElasticityIdx: 78,
      arbitrageLeakagePct: 0,
      regulationCapKIdr: 0,
    },
  },
];

export const MONOPOLY_CASE_STUDIES: MonopolyCaseStudy[] = [
  {
    id: "idn_airline_routes",
    shortLabel: "RI Tarif Pesawat (D3)",
    episode: "Indonesia — Tarif Maskapai: Pelaku Bisnis vs Wisatawan",
    categoryTag: "Pasar Indonesia",
    period: "2022–2025",
    contextSummary:
      "Maskapai menerapkan harga dinamis dan pemisahan tiket (fleksibel vs promo non-refundable). Pelaku bisnis bersifat inelastis sementara wisatawan sangat peka harga.",
    structuralLesson:
      "Segmentasi derajat 3 memaksimalkan laba dengan membebankan tarif lebih tinggi pada segmen inelastis sambil tetap mengisi kursi kosong lewat segmen elastis.",
    defaultParams: {
      pricingRegime: "third_degree",
      marginalCostKIdr: 42,
      fixedCostMIdr: 680,
      segAInterceptKIdr: 230,
      segAElasticityIdx: 24,
      segBInterceptKIdr: 138,
      segBElasticityIdx: 80,
      blockTiersSpreadIdx: 60,
      arbitrageLeakagePct: 8,
      regulationCapKIdr: 0,
    },
  },
  {
    id: "idn_electricity_tiers",
    shortLabel: "RI Tarif Blok Listrik (D2)",
    episode: "Indonesia — Struktur Tarif Blok Daya & Konsumsi Listrik",
    categoryTag: "Pasar Indonesia",
    period: "2020–2025",
    contextSummary:
      "Penyedia listrik menghadapi biaya tetap pembangkit dan jaringan yang tinggi sehingga menerapkan skema blok pemakaian/golongan daya (second-degree tiering).",
    structuralLesson:
      "Penetapan harga bertingkat mengurangi deadweight loss dibanding harga tunggal tinggi sekaligus membantu menutup biaya tetap infrastruktur.",
    defaultParams: {
      pricingRegime: "second_degree",
      marginalCostKIdr: 30,
      fixedCostMIdr: 820,
      segAInterceptKIdr: 195,
      segAElasticityIdx: 32,
      segBInterceptKIdr: 140,
      segBElasticityIdx: 68,
      blockTiersSpreadIdx: 68,
      arbitrageLeakagePct: 0,
      regulationCapKIdr: 0,
    },
  },
  {
    id: "idn_digital_platform",
    shortLabel: "RI SaaS & Streaming",
    episode: "Indonesia — Paket Langganan SaaS, Musik & Kampus (Personal vs Tim)",
    categoryTag: "Pasar Indonesia",
    period: "2021–2025",
    contextSummary:
      "Biaya marjinal melayani pengguna digital tambahan sangat rendah, sehingga operator memadukan tiering fitur (Derajat 2) dan diskon pelajar/regional (Derajat 3).",
    structuralLesson:
      "Pada biaya marjinal rendah, diskriminasi harga membuka akses bagi pengguna berdaya beli rendah tanpa mengorbankan margin pelanggan korporasi.",
    defaultParams: {
      pricingRegime: "third_degree",
      marginalCostKIdr: 14,
      fixedCostMIdr: 520,
      segAInterceptKIdr: 205,
      segAElasticityIdx: 26,
      segBInterceptKIdr: 118,
      segBElasticityIdx: 84,
      blockTiersSpreadIdx: 76,
      arbitrageLeakagePct: 5,
      regulationCapKIdr: 0,
    },
  },
  {
    id: "cls_uniform_lerner",
    shortLabel: "Klasik Indeks Lerner",
    episode: "Teori Klasik — Monopoli Tunggal & Aturan Markup Lerner",
    categoryTag: "Ilustrasi Teori Klasik",
    period: "Model Dasar",
    contextSummary:
      "Perusahaan tunggal memilih output di mana MR = MC lalu menetapkan harga di atas biaya marjinal sebesar invers elastisitas permintaan pasar.",
    structuralLesson:
      "Semakin kecil elastisitas permintaan (makin curam), semakin tinggi indeks Lerner dan semakin besar deadweight loss relatif.",
    defaultParams: {
      pricingRegime: "uniform",
      marginalCostKIdr: 40,
      fixedCostMIdr: 350,
      segAInterceptKIdr: 200,
      segAElasticityIdx: 30,
      segBInterceptKIdr: 145,
      segBElasticityIdx: 55,
      blockTiersSpreadIdx: 55,
      arbitrageLeakagePct: 0,
      regulationCapKIdr: 0,
    },
  },
  {
    id: "cls_perfect_pd",
    shortLabel: "Klasik Derajat 1 (DWL=0)",
    episode: "Teori Klasik — Diskriminasi Harga Sempurna (First-Degree)",
    categoryTag: "Ilustrasi Teori Klasik",
    period: "Model Dasar",
    contextSummary:
      "Dengan informasi sempurna atas kesediaan bayar setiap konsumen dan tanpa kemungkinan jual ulang, monopolis memungut harga reservasi masing-masing.",
    structuralLesson:
      "Derajat 1 bersifat efisien secara alokatif (DWL = 0), tetapi sangat timpang secara distributif karena surplus konsumen menjadi nol.",
    defaultParams: {
      pricingRegime: "first_degree",
      marginalCostKIdr: 35,
      fixedCostMIdr: 400,
      segAInterceptKIdr: 210,
      segAElasticityIdx: 30,
      segBInterceptKIdr: 140,
      segBElasticityIdx: 68,
      blockTiersSpreadIdx: 60,
      arbitrageLeakagePct: 0,
      regulationCapKIdr: 0,
    },
  },
  {
    id: "cls_third_arbitrage",
    shortLabel: "Klasik Arbitrase Derajat 3",
    episode: "Teori Klasik — Diskriminasi Derajat 3 & Kebocoran Arbitrase",
    categoryTag: "Ilustrasi Teori Klasik",
    period: "Model Dasar",
    contextSummary:
      "Jika pembeli dari segmen murah dapat menjual kembali barang ke segmen mahal, selisih harga terkikis dan strategi segmentasi runtuh menuju harga tunggal.",
    structuralLesson:
      "Pencegahan arbitrase (seperti tiket bernama, lisensi non-transfer) adalah syarat mutlak agar diskriminasi harga derajat 3 tetap bertahan.",
    defaultParams: {
      pricingRegime: "third_degree",
      marginalCostKIdr: 38,
      fixedCostMIdr: 420,
      segAInterceptKIdr: 220,
      segAElasticityIdx: 22,
      segBInterceptKIdr: 132,
      segBElasticityIdx: 76,
      blockTiersSpreadIdx: 60,
      arbitrageLeakagePct: 40,
      regulationCapKIdr: 0,
    },
  },
];

function demandSegQ(a: number, b: number, price: number): number {
  return Math.max(0, (a - price) / b);
}

function csAtPrice(a: number, b: number, price: number): number {
  const q = demandSegQ(a, b, price);
  return 0.5 * Math.max(0, a - price) * q;
}

function inverseAggregateDemand(
  qTarget: number,
  aA: number,
  bA: number,
  aB: number,
  bB: number
): number {
  if (qTarget <= 0) return Math.max(aA, aB);
  // Exact piecewise linear inverse of Q(P) = max(0,(aA-P)/bA) + max(0,(aB-P)/bB)
  const hiA = aA;
  const hiB = aB;
  const pTop = Math.max(hiA, hiB);
  const pKink = Math.min(hiA, hiB);
  const qAtKink = demandSegQ(aA, bA, pKink) + demandSegQ(aB, bB, pKink);
  if (qTarget <= qAtKink) {
    // Only the higher-intercept segment is active
    if (aA >= aB) return Math.max(0, aA - bA * qTarget);
    return Math.max(0, aB - bB * qTarget);
  }
  // Both segments active: Q = (aA/bA + aB/bB) - P * (1/bA + 1/bB)
  const sumSlopeInv = 1 / bA + 1 / bB;
  const sumIntercept = aA / bA + aB / bB;
  return clamp((sumIntercept - qTarget) / sumSlopeInv, 0, pTop);
}

function buildMetrics(
  regime: PricingRegime,
  totalOutputKUnits: number,
  revenueMIdr: number,
  consumerSurplusMIdr: number,
  mc: number,
  fc: number,
  tsComp: number
): RegimeMetrics {
  const operatingSurplus = revenueMIdr - mc * totalOutputKUnits;
  const profit = operatingSurplus - fc;
  const totalSurplus = consumerSurplusMIdr + operatingSurplus;
  const dwl = Math.max(0, tsComp - totalSurplus);
  const avgPrice = totalOutputKUnits > 0 ? revenueMIdr / totalOutputKUnits : mc;
  const lerner = avgPrice > 0.01 ? clamp((avgPrice - mc) / avgPrice, 0, 1) : 0;
  const captureShare =
    tsComp > 0 ? clamp((operatingSurplus / tsComp) * 100, 0, 100) : 0;

  return {
    regime,
    label: REGIME_LABELS[regime].full,
    shortLabel: REGIME_LABELS[regime].short,
    totalOutputKUnits: round1(totalOutputKUnits),
    avgPriceKIdr: round1(avgPrice),
    revenueMIdr: round1(revenueMIdr),
    profitMIdr: round1(profit),
    operatingSurplusMIdr: round1(operatingSurplus),
    consumerSurplusMIdr: round1(consumerSurplusMIdr),
    deadweightLossMIdr: round1(dwl),
    totalSurplusMIdr: round1(totalSurplus),
    lernerIndex: round2(lerner),
    captureSharePct: round1(captureShare),
  };
}

export function runMonopolyPricingSimulation(
  raw: MonopolyPricingParams
): MonopolyPricingResult {
  const p: MonopolyPricingParams = {
    pricingRegime: raw.pricingRegime,
    marginalCostKIdr: clamp(raw.marginalCostKIdr, 10, 110),
    fixedCostMIdr: clamp(raw.fixedCostMIdr, 0, 1800),
    segAInterceptKIdr: clamp(raw.segAInterceptKIdr, 120, 260),
    segAElasticityIdx: clamp(raw.segAElasticityIdx, 15, 80),
    segBInterceptKIdr: clamp(raw.segBInterceptKIdr, 70, 200),
    segBElasticityIdx: clamp(raw.segBElasticityIdx, 25, 95),
    blockTiersSpreadIdx: clamp(raw.blockTiersSpreadIdx, 20, 90),
    arbitrageLeakagePct: clamp(raw.arbitrageLeakagePct, 0, 60),
    regulationCapKIdr: clamp(raw.regulationCapKIdr, 0, 220),
  };

  const mc = p.marginalCostKIdr;
  const fc = p.fixedCostMIdr;
  const aA = Math.max(mc + 10, p.segAInterceptKIdr);
  const bA = slopeFromIdx(p.segAElasticityIdx);
  const aB = Math.max(mc + 5, p.segBInterceptKIdr);
  const bB = slopeFromIdx(p.segBElasticityIdx);
  const cap = p.regulationCapKIdr > 0 ? p.regulationCapKIdr : null;

  // 1. Competitive Benchmark (P = MC in both segments)
  const pComp = mc;
  const qAComp = demandSegQ(aA, bA, pComp);
  const qBComp = demandSegQ(aB, bB, pComp);
  const qComp = qAComp + qBComp;
  const csAComp = csAtPrice(aA, bA, pComp);
  const csBComp = csAtPrice(aB, bB, pComp);
  const csComp = csAComp + csBComp;
  const tsComp = csComp; // Under constant MC, PS_comp = 0
  const competitive = buildMetrics(
    "competitive",
    qComp,
    qComp * pComp,
    csComp,
    mc,
    fc,
    tsComp
  );

  // 2. Uniform Monopoly (exact search maximizing (P - mc) * Q_agg(P))
  let bestPu = mc;
  let bestOpU = -1;
  const pUpperSearch = Math.max(aA, aB);
  const maxAllowedP = cap !== null ? Math.min(pUpperSearch, Math.max(mc, cap)) : pUpperSearch;

  for (let price = mc; price <= maxAllowedP + 0.01; price += 0.5) {
    const qTot = demandSegQ(aA, bA, price) + demandSegQ(aB, bB, price);
    const op = (price - mc) * qTot;
    if (op > bestOpU) {
      bestOpU = op;
      bestPu = price;
    }
  }
  const qAU = demandSegQ(aA, bA, bestPu);
  const qBU = demandSegQ(aB, bB, bestPu);
  const qU = qAU + qBU;
  const csU = csAtPrice(aA, bA, bestPu) + csAtPrice(aB, bB, bestPu);
  const uniform = buildMetrics("uniform", qU, bestPu * qU, csU, mc, fc, tsComp);

  // 3. First-Degree Price Discrimination (Perfect: captures 100% surplus up to Q_comp)
  // If regulator imposes cap, buyers pay min(willingness to pay, cap)
  let trFirst = 0;
  let csFirst = 0;
  if (cap === null) {
    trFirst = qComp * mc + tsComp;
    csFirst = 0;
  } else {
    const qCap = demandSegQ(aA, bA, cap) + demandSegQ(aB, bB, cap);
    // Above cap price, surplus goes to consumers; between mc and cap, monopolist extracts
    const csAboveCap = csAtPrice(aA, bA, cap) + csAtPrice(aB, bB, cap);
    trFirst = qComp * mc + Math.max(0, tsComp - csAboveCap);
    csFirst = Math.max(0, csAboveCap);
    // Ensure cap below mc doesn't break non-negative output semantics
    if (cap < mc) {
      trFirst = qCap * cap;
      csFirst = csAboveCap;
    }
  }
  const firstDegree = buildMetrics(
    "first_degree",
    qComp,
    trFirst,
    csFirst,
    mc,
    fc,
    tsComp
  );

  // 4. Second-Degree Price Discrimination (3-Block Volume Tiering on Aggregate Demand)
  const spread = p.blockTiersSpreadIdx / 100;
  // Block boundaries anchored cleanly between Q_u and Q_comp so tiering always extends output
  const q1 = Math.max(4, qU * (0.58 - 0.14 * spread));
  const q2 = Math.max(q1 + 4, qU + (qComp - qU) * (0.42 + 0.15 * spread));
  const q3 = Math.max(q2 + 4, qU + (qComp - qU) * (0.68 + 0.25 * spread));

  const rawP1 = inverseAggregateDemand(q1, aA, bA, aB, bB);
  const rawP2 = inverseAggregateDemand(q2, aA, bA, aB, bB);
  const rawP3 = Math.max(mc + 2, inverseAggregateDemand(q3, aA, bA, aB, bB));

  const p1 = cap !== null ? Math.min(rawP1, cap) : rawP1;
  const p2 = cap !== null ? Math.min(rawP2, cap) : rawP2;
  const p3 = cap !== null ? Math.min(rawP3, cap) : rawP3;

  // Enforce descending block prices strictly >= mc
  const bP1 = Math.max(mc, p1);
  const bP2 = clamp(p2, mc, bP1);
  const bP3 = clamp(p3, mc, bP2);

  const qEnd1 = q1;
  const qEnd2 = q2;
  const qEnd3 = Math.min(qComp, q3);

  const blocks: BlockTierRow[] = [
    {
      tier: "Blok 1 (Utama)",
      qRangeLabel: `0–${round1(qEnd1)} rb`,
      qStart: 0,
      qEnd: round1(qEnd1),
      qtyKUnits: round1(qEnd1),
      priceKIdr: round1(bP1),
      revenueMIdr: round1(qEnd1 * bP1),
    },
    {
      tier: "Blok 2 (Menengah)",
      qRangeLabel: `${round1(qEnd1)}–${round1(qEnd2)} rb`,
      qStart: round1(qEnd1),
      qEnd: round1(qEnd2),
      qtyKUnits: round1(Math.max(0, qEnd2 - qEnd1)),
      priceKIdr: round1(bP2),
      revenueMIdr: round1(Math.max(0, qEnd2 - qEnd1) * bP2),
    },
    {
      tier: "Blok 3 (Diskon Volume)",
      qRangeLabel: `${round1(qEnd2)}–${round1(qEnd3)} rb`,
      qStart: round1(qEnd2),
      qEnd: round1(qEnd3),
      qtyKUnits: round1(Math.max(0, qEnd3 - qEnd2)),
      priceKIdr: round1(bP3),
      revenueMIdr: round1(Math.max(0, qEnd3 - qEnd2) * bP3),
    },
  ];

  const trSecond = blocks.reduce((acc, bl) => acc + bl.revenueMIdr, 0);
  // Exact consumer surplus under piecewise inverse aggregate demand up to qEnd3
  // Compute integral of P_agg(q) dq numerically with fine midpoint rule (400 bins)
  const bins = 200;
  let grossAreaSecond = 0;
  for (let i = 0; i < bins; i++) {
    const qMid = ((i + 0.5) / bins) * qEnd3;
    grossAreaSecond += inverseAggregateDemand(qMid, aA, bA, aB, bB) * (qEnd3 / bins);
  }
  const csSecond = Math.max(0, grossAreaSecond - trSecond);
  const secondDegree = buildMetrics(
    "second_degree",
    qEnd3,
    trSecond,
    csSecond,
    mc,
    fc,
    tsComp
  );

  // 5. Third-Degree Price Discrimination (MR_A = MR_B = MC with optional arbitrage leakage)
  const rawPA = Math.max(mc, (aA + mc) / 2);
  const rawPB = Math.max(mc, (aB + mc) / 2);

  // Arbitrage leakage shrinks the gap toward uniform monopoly price
  const leak = p.arbitrageLeakagePct / 100;
  let pA = rawPA * (1 - leak) + bestPu * leak;
  let pB = rawPB * (1 - leak) + bestPu * leak;

  if (cap !== null) {
    pA = Math.min(pA, cap);
    pB = Math.min(pB, cap);
  }
  pA = Math.max(mc, pA);
  pB = Math.max(mc, pB);

  const qA = demandSegQ(aA, bA, pA);
  const qB = demandSegQ(aB, bB, pB);
  const q3Tot = qA + qB;
  const csA = csAtPrice(aA, bA, pA);
  const csB = csAtPrice(aB, bB, pB);
  const trA = pA * qA;
  const trB = pB * qB;

  const thirdDegree = buildMetrics(
    "third_degree",
    q3Tot,
    trA + trB,
    csA + csB,
    mc,
    fc,
    tsComp
  );

  const segOutcomeA: SegmentOutcome = {
    segmentId: "A",
    label: "Segmen A (Inelastis / Bisnis)",
    interceptKIdr: round1(aA),
    slope: bA,
    priceKIdr: round1(pA),
    outputKUnits: round1(qA),
    elasticityAbs: qA > 0 ? round2((1 / bA) * (pA / qA)) : 0,
    lernerIndex: pA > 0 ? round2((pA - mc) / pA) : 0,
    revenueMIdr: round1(trA),
    consumerSurplusMIdr: round1(csA),
    operatingProfitMIdr: round1((pA - mc) * qA),
    deadweightLossMIdr: round1(Math.max(0, csAComp - (csA + (pA - mc) * qA))),
  };

  const segOutcomeB: SegmentOutcome = {
    segmentId: "B",
    label: "Segmen B (Elastis / Pelajar)",
    interceptKIdr: round1(aB),
    slope: bB,
    priceKIdr: round1(pB),
    outputKUnits: round1(qB),
    elasticityAbs: qB > 0 ? round2((1 / bB) * (pB / qB)) : 0,
    lernerIndex: pB > 0 ? round2((pB - mc) / pB) : 0,
    revenueMIdr: round1(trB),
    consumerSurplusMIdr: round1(csB),
    operatingProfitMIdr: round1((pB - mc) * qB),
    deadweightLossMIdr: round1(Math.max(0, csBComp - (csB + (pB - mc) * qB))),
  };

  const allRegimes = [
    competitive,
    uniform,
    firstDegree,
    secondDegree,
    thirdDegree,
  ];
  const active =
    allRegimes.find((r) => r.regime === p.pricingRegime) ?? thirdDegree;

  // Build Aggregate Curves for Plotting (Q = 0..qMaxPlot)
  const qMaxPlot = Math.ceil(Math.max(qComp * 1.15, 80) / 20) * 20;
  const pMaxPlot = Math.ceil(Math.max(aA, aB, 180) / 20) * 20;
  const steps = 40;
  const curves: AggregateCurvePoint[] = [];
  for (let i = 0; i <= steps; i++) {
    const q = round1((qMaxPlot * i) / steps);
    const pAgg = inverseAggregateDemand(q, aA, bA, aB, bB);
    // Approximate aggregate MR numerically using finite difference of TR(q)
    const dq = 0.5;
    const trNow = q * pAgg;
    const trNext = (q + dq) * inverseAggregateDemand(q + dq, aA, bA, aB, bB);
    const mrRaw = (trNext - trNow) / dq;
    curves.push({
      q,
      demandAggKIdr: round1(pAgg),
      mrApproxKIdr: mrRaw >= 0 ? round1(mrRaw) : null,
      mcKIdr: round1(mc),
      segADemandKIdr: Math.max(0, round1(aA - bA * q)),
      segBDemandKIdr: Math.max(0, round1(aB - bB * q)),
    });
  }

  let policySummary: string;
  if (p.pricingRegime === "first_degree") {
    policySummary = `Diskriminasi harga derajat 1 menghasilkan volume efisien (${active.totalOutputKUnits} rb unit, DWL = Rp ${active.deadweightLossMIdr} jt), namun menyerap ${active.captureSharePct}% total surplus menjadi laba operasi produsen.`;
  } else if (p.pricingRegime === "second_degree") {
    policySummary = `Tiga blok volume bertarif menurun (Rp ${blocks[0].priceKIdr} → ${blocks[1].priceKIdr} → ${blocks[2].priceKIdr} rb) memperluas output menjadi ${active.totalOutputKUnits} rb unit dan menekan DWL dibanding monopoli harga tunggal.`;
  } else if (p.pricingRegime === "third_degree") {
    policySummary = `Segmen A (|E|=${segOutcomeA.elasticityAbs}) dikenai Rp ${segOutcomeA.priceKIdr} rb dan Segmen B (|E|=${segOutcomeB.elasticityAbs}) Rp ${segOutcomeB.priceKIdr} rb (selisih Rp ${round1(Math.abs(pA - pB))} rb). Laba mencapai Rp ${active.profitMIdr} jt vs Rp ${uniform.profitMIdr} jt pada harga tunggal.`;
  } else if (p.pricingRegime === "uniform") {
    policySummary = `Monopoli harga tunggal menetapkan P = Rp ${active.avgPriceKIdr} rb (indeks Lerner ${active.lernerIndex}), memangkas output dari ${competitive.totalOutputKUnits} rb ke ${active.totalOutputKUnits} rb unit dan menimbulkan DWL Rp ${active.deadweightLossMIdr} jt.`;
  } else {
    policySummary = `Acuan persaingan sempurna menetapkan harga tepat pada biaya marjinal (P = MC = Rp ${mc} rb), memaksimalkan total kesejahteraan sosial (Rp ${active.totalSurplusMIdr} jt) tanpa deadweight loss.`;
  }

  return {
    activeRegime: p.pricingRegime,
    active,
    competitive,
    uniform,
    allRegimes,
    segA: segOutcomeA,
    segB: segOutcomeB,
    blocks,
    priceGapABKIdr: round1(Math.abs(pA - pB)),
    qMaxPlot,
    pMaxPlot,
    curves,
    policySummary,
  };
}

export function buildMcMarkupSweep(
  baseParams: MonopolyPricingParams
): McMarkupSweepPoint[] {
  const mcs = [10, 20, 30, 40, 50, 60, 70, 80, 95];
  return mcs.map((mcVal) => {
    const sim = runMonopolyPricingSimulation({
      ...baseParams,
      marginalCostKIdr: mcVal,
    });
    return {
      marginalCostKIdr: mcVal,
      uniformPriceKIdr: sim.uniform.avgPriceKIdr,
      activeProfitMIdr: sim.active.profitMIdr,
      uniformLernerIndex: sim.uniform.lernerIndex,
    };
  });
}

export function buildArbitrageSweep(
  baseParams: MonopolyPricingParams
): ArbitrageSweepPoint[] {
  const leaks = [0, 10, 20, 30, 40, 50, 60];
  return leaks.map((leak) => {
    const sim = runMonopolyPricingSimulation({
      ...baseParams,
      pricingRegime: "third_degree",
      arbitrageLeakagePct: leak,
    });
    return {
      arbitrageLeakagePct: leak,
      profitThirdDegreeMIdr: sim.active.profitMIdr,
      priceGapABKIdr: sim.priceGapABKIdr,
      dwlThirdDegreeMIdr: sim.active.deadweightLossMIdr,
    };
  });
}

export function loadSavedMonopolyScenarios(): SavedMonopolyScenario[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_MONOPOLY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveMonopolyScenario(
  name: string,
  activeCase: MonopolyCaseStudy,
  params: MonopolyPricingParams,
  result: MonopolyPricingResult
): SavedMonopolyScenario[] {
  const existing = loadSavedMonopolyScenarios();
  const nextItem: SavedMonopolyScenario = {
    id: `mono_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name,
    caseId: activeCase.id,
    caseLabel: activeCase.shortLabel,
    params: { ...params },
    activeRegimeLabel: result.active.shortLabel,
    profitMIdr: result.active.profitMIdr,
    consumerSurplusMIdr: result.active.consumerSurplusMIdr,
    deadweightLossMIdr: result.active.deadweightLossMIdr,
    lernerIndex: result.active.lernerIndex,
    createdAt: new Date().toISOString(),
  };
  const updated = [nextItem, ...existing].slice(0, 6);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_MONOPOLY_KEY, JSON.stringify(updated));
    } catch {
      // ignore storage errors
    }
  }
  return updated;
}

export function deleteMonopolyScenario(id: string): SavedMonopolyScenario[] {
  const next = loadSavedMonopolyScenarios().filter((s) => s.id !== id);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_MONOPOLY_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }
  return next;
}

export function clearMonopolyScenarios(): SavedMonopolyScenario[] {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(STORAGE_MONOPOLY_KEY);
    } catch {
      // ignore storage errors
    }
  }
  return [];
}

export interface WelfareShiftRow {
  regime: PricingRegime;
  label: string;
  shortLabel: string;
  csMIdr: number;
  psMIdr: number;
  dwlMIdr: number;
  totalSurplusMIdr: number;
  csSharePct: number;
  psSharePct: number;
  dwlSharePct: number;
  efficiencyPct: number;
  deltaCsVsUniformMIdr: number;
  deltaPsVsUniformMIdr: number;
  deltaDwlVsUniformMIdr: number;
  deltaTsVsUniformMIdr: number;
  welfareVerdict: string;
}

export interface SegmentWelfareShift {
  segmentId: "A" | "B";
  label: string;
  uniformPriceKIdr: number;
  discPriceKIdr: number;
  csUniformMIdr: number;
  csDiscMIdr: number;
  deltaCsMIdr: number;
  psUniformMIdr: number;
  psDiscMIdr: number;
  deltaPsMIdr: number;
  dwlUniformMIdr: number;
  dwlDiscMIdr: number;
  deltaDwlMIdr: number;
}

export interface WelfareAnalysisSummary {
  tsCompMIdr: number;
  rows: WelfareShiftRow[];
  discriminationRows: WelfareShiftRow[];
  thirdDegreeSegments: SegmentWelfareShift[];
  efficiencyNote: string;
}

export function buildWelfareAnalysis(
  result: MonopolyPricingResult,
  params: MonopolyPricingParams
): WelfareAnalysisSummary {
  const tsComp = Math.max(0.01, result.competitive.totalSurplusMIdr);
  const u = result.uniform;
  const mc = clamp(params.marginalCostKIdr, 10, 110);

  const rows: WelfareShiftRow[] = result.allRegimes.map((r) => {
    const csSharePct = round1((r.consumerSurplusMIdr / tsComp) * 100);
    const psSharePct = round1((r.operatingSurplusMIdr / tsComp) * 100);
    const dwlSharePct = round1(Math.max(0, 100 - csSharePct - psSharePct));
    const efficiencyPct = round1((r.totalSurplusMIdr / tsComp) * 100);
    const deltaCs = round1(r.consumerSurplusMIdr - u.consumerSurplusMIdr);
    const deltaPs = round1(r.operatingSurplusMIdr - u.operatingSurplusMIdr);
    const deltaDwl = round1(r.deadweightLossMIdr - u.deadweightLossMIdr);
    const deltaTs = round1(r.totalSurplusMIdr - u.totalSurplusMIdr);

    let welfareVerdict: string;
    if (r.regime === "competitive") {
      welfareVerdict = "Acuan efisiensi tertinggi (DWL = 0)";
    } else if (r.regime === "uniform") {
      welfareVerdict = "Basis perbandingan monopoli tunggal";
    } else if (r.regime === "first_degree") {
      welfareVerdict =
        r.consumerSurplusMIdr <= 0.5
          ? "Efisien alokatif (DWL = 0), seluruh CS pindah ke PS"
          : "Terkendala batas harga; sebagian CS terlindungi";
    } else if (r.regime === "second_degree") {
      welfareVerdict =
        deltaDwl < 0
          ? "Memangkas DWL lewat ekspansi blok volume"
          : "Perluasan blok belum melampaui output tunggal";
    } else {
      welfareVerdict =
        deltaDwl < -0.5
          ? "Naikkan PS & tekan DWL (segmen elastis diuntungkan)"
          : deltaDwl > 0.5
          ? "Naikkan PS namun memperbesar DWL agregat"
          : "Relatif sebanding dengan monopoli harga tunggal";
    }

    return {
      regime: r.regime,
      label: r.label,
      shortLabel: r.shortLabel,
      csMIdr: r.consumerSurplusMIdr,
      psMIdr: r.operatingSurplusMIdr,
      dwlMIdr: r.deadweightLossMIdr,
      totalSurplusMIdr: r.totalSurplusMIdr,
      csSharePct,
      psSharePct,
      dwlSharePct,
      efficiencyPct,
      deltaCsVsUniformMIdr: deltaCs,
      deltaPsVsUniformMIdr: deltaPs,
      deltaDwlVsUniformMIdr: deltaDwl,
      deltaTsVsUniformMIdr: deltaTs,
      welfareVerdict,
    };
  });

  const discriminationRows = rows.filter(
    (r) =>
      r.regime === "first_degree" ||
      r.regime === "second_degree" ||
      r.regime === "third_degree"
  );

  // Per-segment breakdown comparing uniform price vs 3rd-degree segmented price
  const pu = u.avgPriceKIdr;
  const makeSegShift = (seg: typeof result.segA): SegmentWelfareShift => {
    const a = seg.interceptKIdr;
    const b = seg.slope;
    const qCompSeg = demandSegQ(a, b, mc);
    const tsCompSeg = csAtPrice(a, b, mc);

    const qUni = demandSegQ(a, b, pu);
    const csUni = csAtPrice(a, b, pu);
    const psUni = (pu - mc) * qUni;
    const dwlUni = Math.max(0, tsCompSeg - (csUni + psUni));

    const csDisc = seg.consumerSurplusMIdr;
    const psDisc = seg.operatingProfitMIdr;
    const dwlDisc = Math.max(0, tsCompSeg - (csDisc + psDisc));

    // Guard unused qCompSeg while ensuring clarity
    void qCompSeg;

    return {
      segmentId: seg.segmentId,
      label: seg.label,
      uniformPriceKIdr: round1(pu),
      discPriceKIdr: seg.priceKIdr,
      csUniformMIdr: round1(csUni),
      csDiscMIdr: round1(csDisc),
      deltaCsMIdr: round1(csDisc - csUni),
      psUniformMIdr: round1(psUni),
      psDiscMIdr: round1(psDisc),
      deltaPsMIdr: round1(psDisc - psUni),
      dwlUniformMIdr: round1(dwlUni),
      dwlDiscMIdr: round1(dwlDisc),
      deltaDwlMIdr: round1(dwlDisc - dwlUni),
    };
  };

  const thirdDegreeSegments = [
    makeSegShift(result.segA),
    makeSegShift(result.segB),
  ];

  const d1 = discriminationRows.find((r) => r.regime === "first_degree");
  const d2 = discriminationRows.find((r) => r.regime === "second_degree");
  const d3 = discriminationRows.find((r) => r.regime === "third_degree");

  const efficiencyNote =
    d1 && d2 && d3
      ? `Dibanding monopoli harga tunggal (DWL Rp ${u.deadweightLossMIdr} jt, efisiensi ${round1((u.totalSurplusMIdr / tsComp) * 100)}%), Derajat 1 mencapai efisiensi ${d1.efficiencyPct}% (ΔDWL ${d1.deltaDwlVsUniformMIdr} jt, CS Rp ${d1.csMIdr} jt), Derajat 2 ${d2.efficiencyPct}% (ΔDWL ${d2.deltaDwlVsUniformMIdr} jt, CS Rp ${d2.csMIdr} jt), dan Derajat 3 ${d3.efficiencyPct}% (ΔDWL ${d3.deltaDwlVsUniformMIdr} jt, CS Rp ${d3.csMIdr} jt).`
      : "Perbandingan kesejahteraan dihitung terhadap pasar persaingan sempurna.";

  return {
    tsCompMIdr: round1(tsComp),
    rows,
    discriminationRows,
    thirdDegreeSegments,
    efficiencyNote,
  };
}

export interface DeepSurplusRow {
  regime: PricingRegime;
  label: string;
  shortLabel: string;
  csSegAMIdr: number;
  csSegBMIdr: number;
  csTotalMIdr: number;
  psGrossMIdr: number;
  fixedCostMIdr: number;
  netProfitMIdr: number;
  dwlMIdr: number;
  extractedFromCsMIdr: number;
  csRetainedPct: number;
  psCapturedPct: number;
  dwlLostPct: number;
  distributionNote: string;
}

export interface DeepWelfareBreakdown {
  tsCompMIdr: number;
  csCompSegAMIdr: number;
  csCompSegBMIdr: number;
  rows: DeepSurplusRow[];
  synthesisNote: string;
}

export function buildDeepWelfareBreakdown(
  result: MonopolyPricingResult,
  params: MonopolyPricingParams
): DeepWelfareBreakdown {
  const mc = clamp(params.marginalCostKIdr, 10, 110);
  const fc = clamp(params.fixedCostMIdr, 0, 1800);
  const aA = Math.max(mc + 10, clamp(params.segAInterceptKIdr, 120, 260));
  const bA = slopeFromIdx(params.segAElasticityIdx);
  const aB = Math.max(mc + 5, clamp(params.segBInterceptKIdr, 70, 200));
  const bB = slopeFromIdx(params.segBElasticityIdx);
  const cap = params.regulationCapKIdr > 0 ? clamp(params.regulationCapKIdr, 0, 220) : null;

  const csCompA = csAtPrice(aA, bA, mc);
  const csCompB = csAtPrice(aB, bB, mc);
  const tsComp = Math.max(0.01, result.competitive.totalSurplusMIdr);

  const rows: DeepSurplusRow[] = result.allRegimes.map((r) => {
    let csA = 0;
    let csB = 0;
    if (r.regime === "competitive") {
      csA = csCompA;
      csB = csCompB;
    } else if (r.regime === "uniform") {
      csA = csAtPrice(aA, bA, result.uniform.avgPriceKIdr);
      csB = csAtPrice(aB, bB, result.uniform.avgPriceKIdr);
    } else if (r.regime === "first_degree") {
      if (cap !== null) {
        csA = csAtPrice(aA, bA, cap);
        csB = csAtPrice(aB, bB, cap);
      } else {
        csA = 0;
        csB = 0;
      }
    } else if (r.regime === "second_degree") {
      // Allocate total CS proportionally to each segment's residual CS at the marginal block price
      const pEdge = result.blocks[2]?.priceKIdr ?? mc;
      const rawA = csAtPrice(aA, bA, pEdge);
      const rawB = csAtPrice(aB, bB, pEdge);
      const rawSum = rawA + rawB;
      if (rawSum > 0.01) {
        csA = r.consumerSurplusMIdr * (rawA / rawSum);
        csB = r.consumerSurplusMIdr - csA;
      }
    } else {
      csA = result.segA.consumerSurplusMIdr;
      csB = result.segB.consumerSurplusMIdr;
    }

    const csTotal = round1(r.consumerSurplusMIdr);
    const psGross = round1(r.operatingSurplusMIdr);
    const netProfit = round1(psGross - fc);
    const dwl = round1(r.deadweightLossMIdr);
    const extractedFromCs = round1(Math.max(0, psGross));
    const csRetainedPct = round1((csTotal / tsComp) * 100);
    const psCapturedPct = round1((psGross / tsComp) * 100);
    const dwlLostPct = round1(Math.max(0, 100 - csRetainedPct - psCapturedPct));

    let distributionNote: string;
    if (r.regime === "competitive") {
      distributionNote = "Seluruh surplus diterima konsumen (A + B); laba operasi nol.";
    } else if (r.regime === "uniform") {
      distributionNote = "Harga tunggal mentransfer sebagian CS ke produsen dan menciptakan DWL.";
    } else if (r.regime === "first_degree") {
      distributionNote =
        csTotal <= 0.5
          ? "Ekstraksi penuh: 100% surplus konsumen beralih menjadi surplus produsen."
          : "Batas harga melindungi sebagian surplus konsumen segmen A & B.";
    } else if (r.regime === "second_degree") {
      distributionNote = "Tiga blok tarif menangkap surplus awal sambil menyisakan CS pada blok diskon.";
    } else {
      distributionNote = "Segmen A (inelastis) menanggung beban transfer lebih besar dibanding segmen B.";
    }

    return {
      regime: r.regime,
      label: r.label,
      shortLabel: r.shortLabel,
      csSegAMIdr: round1(csA),
      csSegBMIdr: round1(csB),
      csTotalMIdr: csTotal,
      psGrossMIdr: psGross,
      fixedCostMIdr: round1(fc),
      netProfitMIdr: netProfit,
      dwlMIdr: dwl,
      extractedFromCsMIdr: extractedFromCs,
      csRetainedPct,
      psCapturedPct,
      dwlLostPct,
      distributionNote,
    };
  });

  const d1 = rows.find((r) => r.regime === "first_degree");
  const comp = rows.find((r) => r.regime === "competitive");
  const uni = rows.find((r) => r.regime === "uniform");

  const synthesisNote =
    d1 && comp && uni
      ? `Pada persaingan sempurna, konsumen menguasai Rp ${comp.csTotalMIdr} jt (Segmen A Rp ${comp.csSegAMIdr} jt, Segmen B Rp ${comp.csSegBMIdr} jt). Pada diskriminasi derajat 1, Rp ${d1.extractedFromCsMIdr} jt berpindah ke produsen (${d1.psCapturedPct}% dari TS₀), sehingga setelah dikurangi biaya tetap Rp ${fc} jt, laba bersih mencapai Rp ${d1.netProfitMIdr} jt dibanding Rp ${uni.netProfitMIdr} jt pada harga tunggal.`
      : "Dekomposisi surplus konsumen dan produsen dihitung terhadap acuan kompetitif.";

  return {
    tsCompMIdr: round1(tsComp),
    csCompSegAMIdr: round1(csCompA),
    csCompSegBMIdr: round1(csCompB),
    rows,
    synthesisNote,
  };
}

export interface TaxComparisonOutcome {
  id: "first_degree_no_tax" | "competitive_tax" | "first_degree_tax" | "uniform_no_tax";
  label: string;
  shortLabel: string;
  outputKUnits: number;
  consumerPriceKIdr: number;
  producerNetPriceKIdr: number;
  csMIdr: number;
  psMIdr: number;
  taxRevenueMIdr: number;
  dwlMIdr: number;
  socialSurplusMIdr: number; // CS + PS + TaxRevenue
  allocativeEfficiencyPct: number;
  csSharePct: number;
  psSharePct: number;
  taxSharePct: number;
  dwlSharePct: number;
  verdict: string;
}

export interface TaxSweepPoint {
  unitTaxKIdr: number;
  dwlTaxMIdr: number;
  taxRevenueMIdr: number;
  csCompTaxMIdr: number;
  psFirstTaxMIdr: number;
  dwlFirstNoTaxMIdr: number;
  dwlUniformNoTaxMIdr: number;
  outputTaxKUnits: number;
}

export interface TaxVsPerfectPdAnalysis {
  unitTaxKIdr: number;
  tsCompMIdr: number;
  qCompKUnits: number;
  qTaxKUnits: number;
  equivalentTaxForUniformKIdr: number;
  outcomes: TaxComparisonOutcome[];
  taxSweep: TaxSweepPoint[];
  comparisonSummary: string;
  harbergerInsight: string;
  taxCurvePoints: Array<{
    q: number;
    demandKIdr: number;
    mcKIdr: number;
    mcPlusTaxKIdr: number;
  }>;
}

export function buildTaxVsPerfectPdAnalysis(
  params: MonopolyPricingParams,
  unitTaxKIdr: number
): TaxVsPerfectPdAnalysis {
  const mc = clamp(params.marginalCostKIdr, 10, 110);
  const aA = Math.max(mc + 10, clamp(params.segAInterceptKIdr, 120, 260));
  const bA = slopeFromIdx(params.segAElasticityIdx);
  const aB = Math.max(mc + 5, clamp(params.segBInterceptKIdr, 70, 200));
  const bB = slopeFromIdx(params.segBElasticityIdx);
  const tax = clamp(unitTaxKIdr, 0, 90);

  // Baseline without tax or price cap for pure theoretical theorem comparison
  const baseNoCap = runMonopolyPricingSimulation({
    ...params,
    regulationCapKIdr: 0,
  });
  const tsComp = Math.max(0.01, baseNoCap.competitive.totalSurplusMIdr);
  const qComp = baseNoCap.competitive.totalOutputKUnits;
  const uni = baseNoCap.uniform;

  // Quantity tax t shifts constant marginal cost from mc -> mc + t
  const pWithTax = mc + tax;
  const qTax = demandSegQ(aA, bA, pWithTax) + demandSegQ(aB, bB, pWithTax);
  const csTax = csAtPrice(aA, bA, pWithTax) + csAtPrice(aB, bB, pWithTax);
  const taxRev = tax * qTax;
  const dwlTax = Math.max(0, tsComp - (csTax + taxRev));
  const socialTax = csTax + taxRev;
  const effTax = (socialTax / tsComp) * 100;

  // Equivalent tax where competitive market with tax equals uniform monopoly price wedge
  const equivalentTaxForUniformKIdr = round1(Math.max(0, uni.avgPriceKIdr - mc));

  const makeOutcome = (
    id: TaxComparisonOutcome["id"],
    label: string,
    shortLabel: string,
    output: number,
    pCons: number,
    pProd: number,
    cs: number,
    ps: number,
    gr: number,
    dwl: number,
    verdict: string
  ): TaxComparisonOutcome => {
    const social = cs + ps + gr;
    const csShare = round1((cs / tsComp) * 100);
    const psShare = round1((ps / tsComp) * 100);
    const taxShare = round1((gr / tsComp) * 100);
    const dwlShare = round1(Math.max(0, 100 - csShare - psShare - taxShare));
    return {
      id,
      label,
      shortLabel,
      outputKUnits: round1(output),
      consumerPriceKIdr: round1(pCons),
      producerNetPriceKIdr: round1(pProd),
      csMIdr: round1(cs),
      psMIdr: round1(ps),
      taxRevenueMIdr: round1(gr),
      dwlMIdr: round1(dwl),
      socialSurplusMIdr: round1(social),
      allocativeEfficiencyPct: round1((social / tsComp) * 100),
      csSharePct: csShare,
      psSharePct: psShare,
      taxSharePct: taxShare,
      dwlSharePct: dwlShare,
      verdict,
    };
  };

  const outcomes: TaxComparisonOutcome[] = [
    makeOutcome(
      "first_degree_no_tax",
      "Diskriminasi Sempurna (Derajat 1, t = 0)",
      "D1 (Tanpa Pajak)",
      qComp,
      baseNoCap.allRegimes.find((r) => r.regime === "first_degree")?.avgPriceKIdr ?? mc,
      baseNoCap.allRegimes.find((r) => r.regime === "first_degree")?.avgPriceKIdr ?? mc,
      0,
      tsComp,
      0,
      0,
      "Efisiensi alokatif 100% (DWL = 0), tetapi CS = 0 (distribusi timpang)."
    ),
    makeOutcome(
      "competitive_tax",
      `Kompetitif + Pajak Kuantitas (t = Rp ${round1(tax)} rb)`,
      `Komp. + Pajak`,
      qTax,
      pWithTax,
      mc,
      csTax,
      0,
      taxRev,
      dwlTax,
      `Output turun ${round1(Math.max(0, qComp - qTax))} rb unit; timbul segitiga Harberger DWL.`
    ),
    makeOutcome(
      "first_degree_tax",
      `Derajat 1 + Pajak Kuantitas (t = Rp ${round1(tax)} rb)`,
      "D1 + Pajak",
      qTax,
      pWithTax,
      mc,
      0,
      Math.max(0, csTax),
      taxRev,
      dwlTax,
      "DWL & output identik dengan pasar kompetitif berpajak; CS dialihkan ke PS."
    ),
    makeOutcome(
      "uniform_no_tax",
      "Monopoli Harga Tunggal (t = 0)",
      "Monopoli Tunggal",
      uni.totalOutputKUnits,
      uni.avgPriceKIdr,
      uni.avgPriceKIdr,
      uni.consumerSurplusMIdr,
      uni.operatingSurplusMIdr,
      0,
      uni.deadweightLossMIdr,
      `Setara baji pajak t ≈ Rp ${equivalentTaxForUniformKIdr} rb/unit.`
    ),
  ];

  // Sweep t = 0..90 in steps of 5
  const taxSweep: TaxSweepPoint[] = [];
  for (let t = 0; t <= 90; t += 5) {
    const pT = mc + t;
    const qT = demandSegQ(aA, bA, pT) + demandSegQ(aB, bB, pT);
    const csT = csAtPrice(aA, bA, pT) + csAtPrice(aB, bB, pT);
    const grT = t * qT;
    const dwlT = Math.max(0, tsComp - (csT + grT));
    taxSweep.push({
      unitTaxKIdr: t,
      dwlTaxMIdr: round1(dwlT),
      taxRevenueMIdr: round1(grT),
      csCompTaxMIdr: round1(csT),
      psFirstTaxMIdr: round1(csT),
      dwlFirstNoTaxMIdr: 0,
      dwlUniformNoTaxMIdr: uni.deadweightLossMIdr,
      outputTaxKUnits: round1(qT),
    });
  }

  // Curve points for wedge diagram (Q = 0 .. qMax)
  const qMax = Math.ceil(Math.max(qComp * 1.15, 80) / 20) * 20;
  const steps = 40;
  const taxCurvePoints = Array.from({ length: steps + 1 }, (_, i) => {
    const q = round1((qMax * i) / steps);
    return {
      q,
      demandKIdr: round1(inverseAggregateDemand(q, aA, bA, aB, bB)),
      mcKIdr: round1(mc),
      mcPlusTaxKIdr: round1(pWithTax),
    };
  });

  const comparisonSummary =
    tax <= 0.01
      ? "Saat pajak kuantitas t = 0, pasar kompetitif dan diskriminasi derajat 1 sama-sama efisien 100% (DWL = 0), hanya berbeda siapa pemilik surplus."
      : `Dengan pajak kuantitas t = Rp ${round1(tax)} rb/unit, efisiensi alokatif turun menjadi ${round1(effTax)}% (DWL Rp ${round1(dwlTax)} jt) sementara diskriminasi derajat 1 tanpa pajak tetap 100% efisien (DWL = Rp 0 jt). Namun pajak menghasilkan penerimaan negara Rp ${round1(taxRev)} jt yang dapat diredistribusi kembali.`;

  const harbergerInsight =
    tax < equivalentTaxForUniformKIdr
      ? `Pajak t = Rp ${round1(tax)} rb masih lebih kecil dari markup monopoli tunggal (t* ≈ Rp ${equivalentTaxForUniformKIdr} rb), sehingga DWL pajak (Rp ${round1(dwlTax)} jt) lebih rendah daripada DWL monopoli tunggal (Rp ${uni.deadweightLossMIdr} jt).`
      : `Pajak t = Rp ${round1(tax)} rb melampaui atau menyamai markup monopoli tunggal (t* ≈ Rp ${equivalentTaxForUniformKIdr} rb), sehingga DWL pajak (Rp ${round1(dwlTax)} jt) setara atau lebih besar dari DWL monopoli tunggal (Rp ${uni.deadweightLossMIdr} jt).`;

  return {
    unitTaxKIdr: round1(tax),
    tsCompMIdr: round1(tsComp),
    qCompKUnits: round1(qComp),
    qTaxKUnits: round1(qTax),
    equivalentTaxForUniformKIdr,
    outcomes,
    taxSweep,
    comparisonSummary,
    harbergerInsight,
    taxCurvePoints,
  };
}

export interface PolicySimulationParams {
  crossSubsidySurchargeKIdr: number; // 0 - 45 rb Rp/unit levied on Segmen A
  maxProfitMarginPct: number; // 5 - 65 % cap on (P - MC)/P
}

export type PolicyScenarioId =
  | "baseline_d3"
  | "cross_subsidy_only"
  | "margin_cap_only"
  | "combined_policy";

export interface PolicyScenarioOutcome {
  id: PolicyScenarioId;
  label: string;
  shortLabel: string;
  pSegAKIdr: number;
  pSegBKIdr: number;
  qSegAKUnits: number;
  qSegBKUnits: number;
  totalOutputKUnits: number;
  subsidyPoolMIdr: number;
  subsidyPerUnitBKIdr: number;
  firmOperatingMarginPct: number; // (firmRev - TVC) / firmRev * 100
  csSegAMIdr: number;
  csSegBMIdr: number;
  csTotalMIdr: number;
  psGrossMIdr: number;
  netProfitMIdr: number;
  dwlMIdr: number;
  efficiencyPct: number;
  deltaCsBVulnerableMIdr: number;
  deltaOutputBVulnerableKUnits: number;
  vulnerableBelowMc: boolean;
  viableAfterFixedCost: boolean;
  verdict: string;
}

export interface MarginCapSweepPoint {
  maxProfitMarginPct: number;
  pCapKIdr: number;
  netProfitMIdr: number;
  csTotalMIdr: number;
  dwlMIdr: number;
  segBOutputKUnits: number;
}

export interface PolicySimulationResult {
  policyParams: PolicySimulationParams;
  marginCapPriceKIdr: number;
  breakEvenMarginPct: number | null;
  tsCompMIdr: number;
  scenarios: PolicyScenarioOutcome[];
  combined: PolicyScenarioOutcome;
  crossSubsidyOnly: PolicyScenarioOutcome;
  marginCapOnly: PolicyScenarioOutcome;
  baseline: PolicyScenarioOutcome;
  marginSweep: MarginCapSweepPoint[];
  policySummary: string;
  sustainabilityNote: string;
}

function solveBudgetNeutralSubsidyB(
  aB: number,
  bB: number,
  pBBase: number,
  poolMIdr: number
): { pBFinal: number; subBPerUnit: number; qBFinal: number; spentMIdr: number } {
  if (poolMIdr <= 0.001 || pBBase <= 0.001) {
    return {
      pBFinal: pBBase,
      subBPerUnit: 0,
      qBFinal: demandSegQ(aB, bB, pBBase),
      spentMIdr: 0,
    };
  }
  const maxSpend = pBBase * demandSegQ(aB, bB, 0);
  if (poolMIdr >= maxSpend) {
    return {
      pBFinal: 0,
      subBPerUnit: pBBase,
      qBFinal: demandSegQ(aB, bB, 0),
      spentMIdr: maxSpend,
    };
  }
  // Binary search for unit subsidy subB in [0, pBBase] so subB * Q_B(pBBase - subB) == poolMIdr
  let lo = 0;
  let hi = pBBase;
  for (let i = 0; i < 42; i++) {
    const mid = 0.5 * (lo + hi);
    const spend = mid * demandSegQ(aB, bB, pBBase - mid);
    if (spend < poolMIdr) lo = mid;
    else hi = mid;
  }
  const subB = 0.5 * (lo + hi);
  const pBFinal = Math.max(0, pBBase - subB);
  const qBFinal = demandSegQ(aB, bB, pBFinal);
  return { pBFinal, subBPerUnit: subB, qBFinal, spentMIdr: subB * qBFinal };
}

export function runPolicyCrossSubsidyMarginSimulation(
  params: MonopolyPricingParams,
  policyRaw: PolicySimulationParams
): PolicySimulationResult {
  const surcharge = clamp(policyRaw.crossSubsidySurchargeKIdr, 0, 45);
  const marginPct = clamp(policyRaw.maxProfitMarginPct, 5, 65);
  const mc = clamp(params.marginalCostKIdr, 10, 110);
  const fc = clamp(params.fixedCostMIdr, 0, 1800);
  const aA = Math.max(mc + 10, clamp(params.segAInterceptKIdr, 120, 260));
  const bA = slopeFromIdx(params.segAElasticityIdx);
  const aB = Math.max(mc + 5, clamp(params.segBInterceptKIdr, 70, 200));
  const bB = slopeFromIdx(params.segBElasticityIdx);

  // Baseline from 3rd-degree pricing without price cap
  const baseSim = runMonopolyPricingSimulation({
    ...params,
    pricingRegime: "third_degree",
    regulationCapKIdr: 0,
  });
  const tsComp = Math.max(0.01, baseSim.competitive.totalSurplusMIdr);
  const pA0 = baseSim.segA.priceKIdr;
  const pB0 = baseSim.segB.priceKIdr;
  const qB0 = demandSegQ(aB, bB, pB0);
  const csB0 = csAtPrice(aB, bB, pB0);

  // Price cap implied by max operating profit margin: (P - MC) / P <= m  =>  P <= MC / (1 - m)
  const pMarginCap = mc / (1 - marginPct / 100);

  const evalScenario = (
    id: PolicyScenarioId,
    label: string,
    shortLabel: string,
    basePA: number,
    basePB: number,
    surchargeA: number,
    verdict: string
  ): PolicyScenarioOutcome => {
    const effSurcharge = Math.max(0, Math.min(surchargeA, Math.max(0, aA - 1 - basePA)));
    const pA = basePA + effSurcharge;
    const qA = demandSegQ(aA, bA, pA);
    const pool = effSurcharge * qA;
    const subRes = solveBudgetNeutralSubsidyB(aB, bB, basePB, pool);
    const pB = subRes.pBFinal;
    const qB = subRes.qBFinal;

    const csA = csAtPrice(aA, bA, pA);
    const csB = csAtPrice(aB, bB, pB);
    const csTotal = csA + csB;

    // Firm cash revenue equals consumer payments (budget-neutral fund leaves net pool = 0)
    const firmRev = pA * qA + pB * qB;
    const qTot = qA + qB;
    const psGross = firmRev - mc * qTot;
    const netProfit = psGross - fc;
    const dwl = Math.max(0, tsComp - (csTotal + psGross));
    const marginActual =
      firmRev > 0.01 ? clamp((psGross / firmRev) * 100, -100, 100) : 0;

    return {
      id,
      label,
      shortLabel,
      pSegAKIdr: round1(pA),
      pSegBKIdr: round1(pB),
      qSegAKUnits: round1(qA),
      qSegBKUnits: round1(qB),
      totalOutputKUnits: round1(qTot),
      subsidyPoolMIdr: round1(pool),
      subsidyPerUnitBKIdr: round1(subRes.subBPerUnit),
      firmOperatingMarginPct: round1(marginActual),
      csSegAMIdr: round1(csA),
      csSegBMIdr: round1(csB),
      csTotalMIdr: round1(csTotal),
      psGrossMIdr: round1(psGross),
      netProfitMIdr: round1(netProfit),
      dwlMIdr: round1(dwl),
      efficiencyPct: round1(((csTotal + psGross) / tsComp) * 100),
      deltaCsBVulnerableMIdr: round1(csB - csB0),
      deltaOutputBVulnerableKUnits: round1(qB - qB0),
      vulnerableBelowMc: pB < mc - 0.05,
      viableAfterFixedCost: netProfit >= -0.05,
      verdict,
    };
  };

  const baseline = evalScenario(
    "baseline_d3",
    "Tanpa Kebijakan (Derajat 3 Bebas)",
    "Tanpa Kebijakan",
    pA0,
    pB0,
    0,
    "Acuan monopoli segmentasi tanpa pembatasan margin atau subsidi silang."
  );

  const crossSubsidyOnly = evalScenario(
    "cross_subsidy_only",
    `Subsidi Silang Saja (+Rp ${round1(surcharge)} rb A → B)`,
    "Subsidi Silang",
    pA0,
    pB0,
    surcharge,
    "Meringankan tarif segmen rentan (B) lewat pungutan tambahan segmen mampu (A)."
  );

  const pACap = Math.max(mc, Math.min(pA0, pMarginCap));
  const pBCap = Math.max(mc, Math.min(pB0, pMarginCap));

  const marginCapOnly = evalScenario(
    "margin_cap_only",
    `Batas Margin Laba Maks (${round1(marginPct)}%)`,
    "Batas Margin",
    pACap,
    pBCap,
    0,
    `Membatasi harga maks ≤ Rp ${round1(pMarginCap)} rb/unit untuk menekan markup berlebih.`
  );

  const combined = evalScenario(
    "combined_policy",
    `Kombinasi (Margin ≤ ${round1(marginPct)}% + Subsidi Silang)`,
    "Kombinasi",
    pACap,
    pBCap,
    surcharge,
    "Mengendalikan laba operator sekaligus memperluas keterjangkauan konsumen rentan."
  );

  // Margin cap sweep (5..65 step 5)
  const marginSweep: MarginCapSweepPoint[] = [];
  for (let m = 5; m <= 65; m += 5) {
    const capP = mc / (1 - m / 100);
    const pa = Math.max(mc, Math.min(pA0, capP));
    const pb = Math.max(mc, Math.min(pB0, capP));
    const qa = demandSegQ(aA, bA, pa);
    const qb = demandSegQ(aB, bB, pb);
    const csa = csAtPrice(aA, bA, pa);
    const csb = csAtPrice(aB, bB, pb);
    const ps = (pa - mc) * qa + (pb - mc) * qb;
    marginSweep.push({
      maxProfitMarginPct: m,
      pCapKIdr: round1(capP),
      netProfitMIdr: round1(ps - fc),
      csTotalMIdr: round1(csa + csb),
      dwlMIdr: round1(Math.max(0, tsComp - (csa + csb + ps))),
      segBOutputKUnits: round1(qb),
    });
  }

  // Find minimum break-even profit margin cap (if feasible under unregulated D3)
  let breakEvenMarginPct: number | null = null;
  if (baseline.netProfitMIdr >= 0) {
    for (let m = 1; m <= 95; m += 0.5) {
      const capP = mc / (1 - m / 100);
      const pa = Math.max(mc, Math.min(pA0, capP));
      const pb = Math.max(mc, Math.min(pB0, capP));
      const ps = (pa - mc) * demandSegQ(aA, bA, pa) + (pb - mc) * demandSegQ(aB, bB, pb);
      if (ps >= fc) {
        breakEvenMarginPct = round1(m);
        break;
      }
    }
  }

  const policySummary =
    `Kebijakan kombinasi memangkas tarif konsumen rentan (Segmen B) dari Rp ${baseline.pSegBKIdr} rb ke Rp ${combined.pSegBKIdr} rb/unit (ΔCS B ${combined.deltaCsBVulnerableMIdr >= 0 ? "+" : ""}Rp ${combined.deltaCsBVulnerableMIdr} jt, ΔQ B ${combined.deltaOutputBVulnerableKUnits >= 0 ? "+" : ""}${combined.deltaOutputBVulnerableKUnits} rb unit) dengan dana subsidi silang Rp ${combined.subsidyPoolMIdr} jt dan margin operasi aktual ${combined.firmOperatingMarginPct}%.`;

  const sustainabilityNote = combined.viableAfterFixedCost
    ? `Secara finansial berkelanjutan: laba bersih operator Rp ${combined.netProfitMIdr} jt masih menutup biaya tetap Rp ${fc} jt` +
      (breakEvenMarginPct !== null
        ? ` (batas margin impas minimum sekitar ${breakEvenMarginPct}%).`
        : ".")
    : `Peringatan keberlanjutan: pada batas margin ${round1(marginPct)}%, laba bersih operator defisit Rp ${combined.netProfitMIdr} jt (tidak cukup menutup FC Rp ${fc} jt)` +
      (breakEvenMarginPct !== null
        ? `. Naikkan batas margin ke ≥ ${breakEvenMarginPct}% atau berikan subsidi fiskal tetap.`
        : ".");

  return {
    policyParams: {
      crossSubsidySurchargeKIdr: round1(surcharge),
      maxProfitMarginPct: round1(marginPct),
    },
    marginCapPriceKIdr: round1(pMarginCap),
    breakEvenMarginPct,
    tsCompMIdr: round1(tsComp),
    scenarios: [baseline, crossSubsidyOnly, marginCapOnly, combined],
    combined,
    crossSubsidyOnly,
    marginCapOnly,
    baseline,
    marginSweep,
    policySummary,
    sustainabilityNote,
  };
}

