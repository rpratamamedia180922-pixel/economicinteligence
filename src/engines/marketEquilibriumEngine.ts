export type StatutoryTaxSide = "seller" | "buyer";
export type PriceControlMode = "none" | "ceiling" | "floor";

export interface MarketEquilibriumParams {
  demandInterceptKIdr: number; // 80 - 220 rb Rp/unit kemauan bayar maks dasar
  supplyInterceptKIdr: number; // 0 - 80 rb Rp/unit biaya marjinal minimum dasar
  demandElasticityIdx: number; // 15 - 95 makin tinggi makin landai (elastis)
  supplyElasticityIdx: number; // 15 - 95 makin tinggi makin landai (elastis)
  demandShiftKIdr: number; // -35 - +35 rb Rp guncangan permintaan
  supplyShiftKIdr: number; // -35 - +35 rb Rp guncangan penawaran (+ = turun biaya)
  unitTaxKIdr: number; // -40 - +60 rb Rp/unit (+ = pajak spesifik, - = subsidi)
  statutorySide: StatutoryTaxSide; // seller | buyer (uji invariansi insidensi)
  controlMode: PriceControlMode; // none | ceiling (HET) | floor (HPP)
  priceCeilingKIdr: number; // 20 - 150 rb Rp/unit batas harga atas (HET)
  priceFloorKIdr: number; // 20 - 160 rb Rp/unit batas harga bawah (HPP)
}

export type MarketPolicyStatus =
  | "Ekuilibrium Kompetitif Efisien"
  | "Intervensi Pajak & Deadweight Loss"
  | "Subsidi Harga & Beban Fiskal"
  | "HET Mengikat & Kelangkaan"
  | "HPP Mengikat & Surplus Pasokan";

export interface CurvePoint {
  q: number;
  demandKIdr: number;
  supplyKIdr: number;
  shiftedDemandKIdr: number | null;
  shiftedSupplyKIdr: number | null;
}

export interface PolygonCoord {
  name: string;
  color: string;
  points: Array<[number, number]>; // [q, price]
}

export interface MarketWelfareRow {
  metric: string;
  baseline: number;
  current: number;
  delta: number;
  unit: string;
  note: string;
}

export interface MarketEquilibriumResult {
  // Effective linear coefficients: Pd = A - bQ, Ps = C + dQ
  effectiveA: number;
  effectiveC: number;
  slopeB: number;
  slopeD: number;
  qMaxPlot: number;
  pMaxPlot: number;
  // Baseline free market
  p0KIdr: number;
  q0KUnits: number;
  cs0MIdr: number;
  ps0MIdr: number;
  ts0MIdr: number;
  // Active outcome
  pBuyerKIdr: number;
  pSellerKIdr: number;
  qTradedKUnits: number;
  qDemandedAtPrice: number;
  qSuppliedAtPrice: number;
  shortageKUnits: number;
  surplusKUnits: number;
  isControlBinding: boolean;
  // Welfare (jt Rp; because Q in ribu unit × P in rb Rp/unit = jt Rp!)
  consumerSurplusMIdr: number;
  producerSurplusMIdr: number;
  govBalanceMIdr: number; // + penerimaan pajak, - beban subsidi
  deadweightLossMIdr: number;
  totalSurplusMIdr: number; // CS + PS + GR
  // Tax incidence (invariant to statutorySide)
  consumerTaxBurdenSharePct: number;
  producerTaxBurdenSharePct: number;
  consumerBurdenPerUnitKIdr: number;
  producerBurdenPerUnitKIdr: number;
  // Point elasticities at baseline equilibrium
  demandElasticityAtEq: number;
  supplyElasticityAtEq: number;
  // Status & text
  status: MarketPolicyStatus;
  policySummary: string;
  // Visualization data
  curves: CurvePoint[];
  polygons: {
    cs: PolygonCoord;
    ps: PolygonCoord;
    gov: PolygonCoord | null;
    dwl: PolygonCoord | null;
  };
  welfareTable: MarketWelfareRow[];
}

export interface MarketCaseStudy {
  id: string;
  shortLabel: string;
  episode: string;
  categoryTag: "Pasar Indonesia" | "Ilustrasi Teori Klasik";
  period: string;
  unitLabel: string;
  contextSummary: string;
  structuralLesson: string;
  defaultParams: MarketEquilibriumParams;
}

export interface MarketPreset {
  id: string;
  label: string;
  description: string;
  params: MarketEquilibriumParams;
}

export interface SavedMarketScenario {
  id: string;
  name: string;
  caseId: string;
  caseLabel: string;
  params: MarketEquilibriumParams;
  qTradedKUnits: number;
  pBuyerKIdr: number;
  deadweightLossMIdr: number;
  govBalanceMIdr: number;
  status: MarketPolicyStatus;
  createdAt: string;
}

export interface LafferTaxSweepPoint {
  unitTaxKIdr: number;
  govRevenueMIdr: number;
  deadweightLossMIdr: number;
  qTradedKUnits: number;
}

export interface ElasticityIncidenceSweepPoint {
  demandElasticityIdx: number;
  consumerBurdenSharePct: number;
  producerBurdenSharePct: number;
  deadweightLossMIdr: number;
}

export interface PriceControlSweepPoint {
  controlPriceKIdr: number;
  shortageKUnits: number;
  surplusKUnits: number;
  deadweightLossMIdr: number;
  qTradedKUnits: number;
}

const STORAGE_MARKET_KEY = "ei_market_equilibrium_scenarios_v1";

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

function round2(v: number): number {
  return Math.round(v * 100) / 100;
}

export const DEFAULT_MARKET_PARAMS: MarketEquilibriumParams = {
  demandInterceptKIdr: 150,
  supplyInterceptKIdr: 20,
  demandElasticityIdx: 48,
  supplyElasticityIdx: 54,
  demandShiftKIdr: 0,
  supplyShiftKIdr: 0,
  unitTaxKIdr: 20,
  statutorySide: "seller",
  controlMode: "none",
  priceCeilingKIdr: 62,
  priceFloorKIdr: 108,
};

export const MARKET_PRESETS: MarketPreset[] = [
  {
    id: "free_competitive",
    label: "Pasar Kompetitif Bebas",
    description:
      "Tanpa pajak maupun kontrol harga. Kuantitas transaksi mencapai maksimum efisien dengan deadweight loss nol.",
    params: {
      demandInterceptKIdr: 150,
      supplyInterceptKIdr: 20,
      demandElasticityIdx: 50,
      supplyElasticityIdx: 52,
      demandShiftKIdr: 0,
      supplyShiftKIdr: 0,
      unitTaxKIdr: 0,
      statutorySide: "seller",
      controlMode: "none",
      priceCeilingKIdr: 62,
      priceFloorKIdr: 108,
    },
  },
  {
    id: "specific_tax_dwl",
    label: "Pajak Spesifik & DWL (Inelastis)",
    description:
      "Cukai atau pajak Rp 28 rb/unit pada barang berpermintaan inelastis. Konsumen menanggung porsi beban lebih besar sementara DWL muncul.",
    params: {
      demandInterceptKIdr: 165,
      supplyInterceptKIdr: 18,
      demandElasticityIdx: 24,
      supplyElasticityIdx: 68,
      demandShiftKIdr: 0,
      supplyShiftKIdr: 0,
      unitTaxKIdr: 28,
      statutorySide: "seller",
      controlMode: "none",
      priceCeilingKIdr: 62,
      priceFloorKIdr: 108,
    },
  },
  {
    id: "binding_het_ceiling",
    label: "HET Mengikat & Kelangkaan",
    description:
      "Batas harga atas (HET) dipatok di bawah harga pasar. Menekan harga bagi sebagian pembeli yang beruntung, tetapi memicu kelangkaan pasokan.",
    params: {
      demandInterceptKIdr: 150,
      supplyInterceptKIdr: 20,
      demandElasticityIdx: 48,
      supplyElasticityIdx: 54,
      demandShiftKIdr: 10,
      supplyShiftKIdr: -8,
      unitTaxKIdr: 0,
      statutorySide: "seller",
      controlMode: "ceiling",
      priceCeilingKIdr: 58,
      priceFloorKIdr: 108,
    },
  },
  {
    id: "binding_hpp_floor",
    label: "Harga Dasar (HPP) & Surplus",
    description:
      "Harga dasar (HPP) ditetapkan di atas ekuilibrium pasar untuk melindungi produsen, namun memunculkan surplus produksi tak terserap pasar.",
    params: {
      demandInterceptKIdr: 145,
      supplyInterceptKIdr: 22,
      demandElasticityIdx: 55,
      supplyElasticityIdx: 50,
      demandShiftKIdr: 0,
      supplyShiftKIdr: 6,
      unitTaxKIdr: 0,
      statutorySide: "seller",
      controlMode: "floor",
      priceCeilingKIdr: 62,
      priceFloorKIdr: 104,
    },
  },
];

export const MARKET_CASE_STUDIES: MarketCaseStudy[] = [
  {
    id: "idn_cooking_oil_het",
    shortLabel: "RI HET Minyak Goreng",
    episode: "Indonesia — HET Minyak Goreng & Kelangkaan Ritel",
    categoryTag: "Pasar Indonesia",
    period: "2022–2024",
    unitLabel: "rb Rp/liter",
    contextSummary:
      "Saat lonjakan harga CPO global menggeser penawaran ke kiri, penetapan HET di bawah harga keseimbangan memicu kelangkaan stok di ritel modern dan munculnya pasar paralel.",
    structuralLesson:
      "Batas harga atas yang mengikat menggeser kesejahteraan dari produsen ke sebagian pembeli namun menurunkan volume transaksi serta menciptakan deadweight loss.",
    defaultParams: {
      demandInterceptKIdr: 150,
      supplyInterceptKIdr: 20,
      demandElasticityIdx: 38,
      supplyElasticityIdx: 56,
      demandShiftKIdr: 10,
      supplyShiftKIdr: -12,
      unitTaxKIdr: 0,
      statutorySide: "seller",
      controlMode: "ceiling",
      priceCeilingKIdr: 56,
      priceFloorKIdr: 108,
    },
  },
  {
    id: "idn_excise_tax",
    shortLabel: "RI Cukai Rokok / MBDK",
    episode: "Indonesia — Cukai Spesifik Hasil Tembakau & Minuman Berpemanis",
    categoryTag: "Pasar Indonesia",
    period: "2020–2025",
    unitLabel: "rb Rp/bungkus",
    contextSummary:
      "Karena permintaan produk adiktif cenderung inelastis, kenaikan tarif cukai spesifik terutama diteruskan ke harga eceran pembeli sembari menghasilkan penerimaan negara besar.",
    structuralLesson:
      "Semakin inelastis permintaan dibanding penawaran, semakin besar porsi beban pajak yang ditanggung konsumen akhir dan semakin kecil penurunan volume konsumsi.",
    defaultParams: {
      demandInterceptKIdr: 175,
      supplyInterceptKIdr: 18,
      demandElasticityIdx: 22,
      supplyElasticityIdx: 72,
      demandShiftKIdr: 0,
      supplyShiftKIdr: 0,
      unitTaxKIdr: 32,
      statutorySide: "seller",
      controlMode: "none",
      priceCeilingKIdr: 62,
      priceFloorKIdr: 108,
    },
  },
  {
    id: "idn_rice_hpp",
    shortLabel: "RI HPP Gabah & Beras",
    episode: "Indonesia — Harga Pembelian Pemerintah (HPP) Gabah Kering Panen",
    categoryTag: "Pasar Indonesia",
    period: "2021–2025",
    unitLabel: "rb Rp/10kg",
    contextSummary:
      "Penetapan HPP saat panen raya melindungi pendapatan petani dari kejatuhan harga, tetapi tanpa serapan cadangan pangan menimbulkan kelebihan pasokan di tingkat penggilingan.",
    structuralLesson:
      "Harga dasar melindungi produsen yang berhasil menjual, namun mengurangi volume serapan pasar swasta jika ditetapkan jauh di atas harga ekuilibrium.",
    defaultParams: {
      demandInterceptKIdr: 145,
      supplyInterceptKIdr: 20,
      demandElasticityIdx: 44,
      supplyElasticityIdx: 52,
      demandShiftKIdr: 0,
      supplyShiftKIdr: 12,
      unitTaxKIdr: 0,
      statutorySide: "seller",
      controlMode: "floor",
      priceCeilingKIdr: 62,
      priceFloorKIdr: 100,
    },
  },
  {
    id: "cls_marshallian_cross",
    shortLabel: "Klasik Marshallian Cross",
    episode: "Teori Klasik — Keseimbangan Marshallian & Efisiensi Pareto",
    categoryTag: "Ilustrasi Teori Klasik",
    period: "Model Dasar",
    unitLabel: "rb Rp/unit",
    contextSummary:
      "Ilustrasi klasik Alfred Marshall tempat kurva permintaan dan penawaran bertemu tanpa hambatan regulasi, memaksimalkan jumlah surplus konsumen dan surplus produsen.",
    structuralLesson:
      "Di titik keseimbangan kompetitif, nilai manfaat marjinal konsumen tepat sama dengan biaya marjinal produsen sehingga DWL sama dengan nol.",
    defaultParams: {
      demandInterceptKIdr: 150,
      supplyInterceptKIdr: 20,
      demandElasticityIdx: 50,
      supplyElasticityIdx: 50,
      demandShiftKIdr: 0,
      supplyShiftKIdr: 0,
      unitTaxKIdr: 0,
      statutorySide: "seller",
      controlMode: "none",
      priceCeilingKIdr: 62,
      priceFloorKIdr: 108,
    },
  },
  {
    id: "cls_tax_incidence_elastic",
    shortLabel: "Klasik Insidensi Pajak",
    episode: "Teori Klasik — Invariansi Hukum & Perangkap Elastisitas",
    categoryTag: "Ilustrasi Teori Klasik",
    period: "Model Dasar",
    unitLabel: "rb Rp/unit",
    contextSummary:
      "Ketika penawaran jauh lebih inelastis daripada permintaan (mis. tanah atau barang langka), produsenlah yang menyerap sebagian besar beban pajak meskipun pajak dipungut dari pembeli.",
    structuralLesson:
      "Ubah sisi pemungutan hukum antara Penjual dan Pembeli untuk membuktikan bahwa harga efektif, kuantitas, dan pembagian beban pajak tetap identik.",
    defaultParams: {
      demandInterceptKIdr: 155,
      supplyInterceptKIdr: 10,
      demandElasticityIdx: 76,
      supplyElasticityIdx: 22,
      demandShiftKIdr: 0,
      supplyShiftKIdr: 0,
      unitTaxKIdr: 26,
      statutorySide: "buyer",
      controlMode: "none",
      priceCeilingKIdr: 62,
      priceFloorKIdr: 108,
    },
  },
  {
    id: "cls_subsidy_wedge",
    shortLabel: "Klasik Subsidi Per Unit",
    episode: "Teori Klasik — Subsidi Per Unit & Beban Mati Konsumsi Berlebih",
    categoryTag: "Ilustrasi Teori Klasik",
    period: "Model Dasar",
    unitLabel: "rb Rp/unit",
    contextSummary:
      "Subsidi per unit menekan harga pembeli dan mendorong produksi melampaui titik optimal, namun biaya fiskal pemerintah selalu melebihi tambahan surplus konsumen dan produsen.",
    structuralLesson:
      "Over-produksi dari subsidi menimbulkan segitiga deadweight loss karena unit tambahan berbiaya lebih tinggi daripada kemauan bayar konsumennya.",
    defaultParams: {
      demandInterceptKIdr: 145,
      supplyInterceptKIdr: 24,
      demandElasticityIdx: 54,
      supplyElasticityIdx: 54,
      demandShiftKIdr: 0,
      supplyShiftKIdr: 0,
      unitTaxKIdr: -24,
      statutorySide: "seller",
      controlMode: "none",
      priceCeilingKIdr: 62,
      priceFloorKIdr: 108,
    },
  },
];

function computeSlopeFromElasticityIdx(idx: number): number {
  // Higher elasticity index => flatter curve (smaller slope b or d)
  // Range ~2.0 (very inelastic/steep) down to ~0.35 (very elastic/flat)
  const norm = clamp(idx, 15, 95);
  return round2(2.35 - (norm / 100) * 1.95);
}

export function runMarketEquilibriumSimulation(
  raw: MarketEquilibriumParams
): MarketEquilibriumResult {
  const p: MarketEquilibriumParams = {
    demandInterceptKIdr: clamp(raw.demandInterceptKIdr, 80, 220),
    supplyInterceptKIdr: clamp(raw.supplyInterceptKIdr, 0, 80),
    demandElasticityIdx: clamp(raw.demandElasticityIdx, 15, 95),
    supplyElasticityIdx: clamp(raw.supplyElasticityIdx, 15, 95),
    demandShiftKIdr: clamp(raw.demandShiftKIdr, -35, 35),
    supplyShiftKIdr: clamp(raw.supplyShiftKIdr, -35, 35),
    unitTaxKIdr: clamp(raw.unitTaxKIdr, -40, 60),
    statutorySide: raw.statutorySide,
    controlMode: raw.controlMode,
    priceCeilingKIdr: clamp(raw.priceCeilingKIdr, 20, 150),
    priceFloorKIdr: clamp(raw.priceFloorKIdr, 20, 160),
  };

  const b = computeSlopeFromElasticityIdx(p.demandElasticityIdx);
  const d = computeSlopeFromElasticityIdx(p.supplyElasticityIdx);
  const A = Math.max(40, p.demandInterceptKIdr + p.demandShiftKIdr);
  const C = clamp(p.supplyInterceptKIdr - p.supplyShiftKIdr, 0, A - 12);

  // Baseline free-market equilibrium (t = 0, no price controls)
  const q0 = Math.max(1, (A - C) / (b + d));
  const p0 = A - b * q0;
  const cs0 = 0.5 * (A - p0) * q0;
  const ps0 = 0.5 * (p0 - C) * q0;
  const ts0 = cs0 + ps0;

  // Point elasticities at baseline equilibrium (P0, Q0)
  const demandElasticityAtEq = round2((1 / b) * (p0 / q0));
  const supplyElasticityAtEq = round2((1 / d) * (p0 / q0));

  // Uncontrolled equilibrium with tax/subsidy wedge t
  const t = p.unitTaxKIdr;
  const qUncontrolled = Math.max(0, (A - C - t) / (b + d));
  const pSellerUncontrolled = C + d * qUncontrolled;
  const pBuyerUncontrolled =
    qUncontrolled > 0 ? pSellerUncontrolled + t : A;

  // Tax incidence shares (strictly invariant to statutorySide!)
  const consumerTaxBurdenSharePct = round1((b / (b + d)) * 100);
  const producerTaxBurdenSharePct = round1(100 - consumerTaxBurdenSharePct);
  const consumerBurdenPerUnitKIdr = round2(t * (b / (b + d)));
  const producerBurdenPerUnitKIdr = round2(t * (d / (b + d)));

  // Active state variables
  let pBuyer = pBuyerUncontrolled;
  let pSeller = pSellerUncontrolled;
  let qTraded = qUncontrolled;
  let qDem = qUncontrolled;
  let qSup = qUncontrolled;
  let shortage = 0;
  let surplus = 0;
  let isControlBinding = false;
  let cs = 0;
  let ps = 0;
  let gov = 0;
  let dwl = 0;

  if (
    p.controlMode === "ceiling" &&
    p.priceCeilingKIdr < pBuyerUncontrolled - 0.05
  ) {
    isControlBinding = true;
    pBuyer = p.priceCeilingKIdr;
    pSeller = Math.max(0, pBuyer - t);
    qDem = Math.max(0, (A - pBuyer) / b);
    qSup = Math.max(0, (pSeller - C) / d);
    qTraded = Math.min(qDem, qSup);
    shortage = Math.max(0, qDem - qSup);
    const pdAtTrade = A - b * qTraded;
    cs = 0.5 * (A + pdAtTrade - 2 * pBuyer) * qTraded;
    ps = 0.5 * (pSeller - C) * qTraded;
    gov = t * qTraded;
    dwl = Math.max(0, ts0 - (cs + ps + gov));
  } else if (
    p.controlMode === "floor" &&
    p.priceFloorKIdr > pSellerUncontrolled + 0.05
  ) {
    isControlBinding = true;
    pSeller = p.priceFloorKIdr;
    pBuyer = pSeller + t;
    qDem = Math.max(0, (A - pBuyer) / b);
    qSup = Math.max(0, (pSeller - C) / d);
    qTraded = Math.min(qDem, qSup);
    surplus = Math.max(0, qSup - qDem);
    const psAtTrade = C + d * qTraded;
    cs = 0.5 * (A - pBuyer) * qTraded;
    ps = 0.5 * (2 * pSeller - psAtTrade - C) * qTraded;
    gov = t * qTraded;
    dwl = Math.max(0, ts0 - (cs + ps + gov));
  } else {
    // Pure free market or pure tax/subsidy wedge
    cs = 0.5 * (A - pBuyer) * qTraded;
    ps = 0.5 * (pSeller - C) * qTraded;
    gov = t * qTraded;
    dwl = Math.max(0, ts0 - (cs + ps + gov));
  }

  const totalSurplus = cs + ps + gov;

  // Plot extents
  const qMaxRaw = Math.max(q0 * 1.9, qDem * 1.15, qSup * 1.15, qTraded * 1.35, 80);
  const qMaxPlot = Math.ceil(qMaxRaw / 20) * 20;
  const pMaxPlot = Math.ceil(Math.max(A + 15, pBuyer + 20, pSeller + 20, 140) / 20) * 20;

  // Curves (26 smooth points from 0..qMaxPlot)
  const curves: CurvePoint[] = [];
  const steps = 25;
  for (let i = 0; i <= steps; i++) {
    const q = round1((qMaxPlot * i) / steps);
    const demandKIdr = Math.max(0, round1(A - b * q));
    const supplyKIdr = round1(C + d * q);
    const shiftedDemandKIdr =
      Math.abs(t) > 0.01 && p.statutorySide === "buyer"
        ? Math.max(0, round1(A - t - b * q))
        : null;
    const shiftedSupplyKIdr =
      Math.abs(t) > 0.01 && p.statutorySide === "seller"
        ? Math.max(0, round1(C + t + d * q))
        : null;
    curves.push({
      q,
      demandKIdr,
      supplyKIdr,
      shiftedDemandKIdr,
      shiftedSupplyKIdr,
    });
  }

  // Welfare shading polygons (ordered clockwise for clean ECharts polygon rendering)
  const pdTrade = A - b * qTraded;
  const psTrade = C + d * qTraded;

  const csPoints: Array<[number, number]> =
    qTraded > 0
      ? Math.abs(pdTrade - pBuyer) > 0.1
        ? [
            [0, round1(A)],
            [round1(qTraded), round1(pdTrade)],
            [round1(qTraded), round1(pBuyer)],
            [0, round1(pBuyer)],
          ]
        : [
            [0, round1(A)],
            [round1(qTraded), round1(pBuyer)],
            [0, round1(pBuyer)],
          ]
      : [];

  const psPoints: Array<[number, number]> =
    qTraded > 0
      ? Math.abs(pSeller - psTrade) > 0.1
        ? [
            [0, round1(C)],
            [round1(qTraded), round1(psTrade)],
            [round1(qTraded), round1(pSeller)],
            [0, round1(pSeller)],
          ]
        : [
            [0, round1(C)],
            [round1(qTraded), round1(pSeller)],
            [0, round1(pSeller)],
          ]
      : [];

  const govPolygon: PolygonCoord | null =
    Math.abs(t) > 0.1 && qTraded > 0
      ? {
          name: t > 0 ? "Penerimaan Pajak" : "Beban Subsidi",
          color: t > 0 ? "rgba(180, 83, 9, 0.24)" : "rgba(15, 118, 110, 0.2)",
          points: [
            [0, round1(pSeller)],
            [round1(qTraded), round1(pSeller)],
            [round1(qTraded), round1(pBuyer)],
            [0, round1(pBuyer)],
          ],
        }
      : null;

  const dwlPolygon: PolygonCoord | null =
    dwl > 0.5 && Math.abs(q0 - qTraded) > 0.2
      ? {
          name: "Deadweight Loss (DWL)",
          color: "rgba(227, 18, 11, 0.24)",
          points:
            qTraded <= q0
              ? [
                  [round1(qTraded), round1(pdTrade)],
                  [round1(q0), round1(p0)],
                  [round1(qTraded), round1(psTrade)],
                ]
              : [
                  [round1(q0), round1(p0)],
                  [round1(qTraded), round1(psTrade)],
                  [round1(qTraded), round1(pdTrade)],
                ],
        }
      : null;

  // Policy Status Classification
  let status: MarketPolicyStatus;
  if (isControlBinding && p.controlMode === "ceiling") {
    status = "HET Mengikat & Kelangkaan";
  } else if (isControlBinding && p.controlMode === "floor") {
    status = "HPP Mengikat & Surplus Pasokan";
  } else if (t > 0.1) {
    status = "Intervensi Pajak & Deadweight Loss";
  } else if (t < -0.1) {
    status = "Subsidi Harga & Beban Fiskal";
  } else {
    status = "Ekuilibrium Kompetitif Efisien";
  }

  let policySummary: string;
  if (status === "HET Mengikat & Kelangkaan") {
    policySummary = `Batas harga atas Rp ${round1(pBuyer)} rb berada di bawah ekuilibrium Rp ${round1(p0)} rb sehingga memicu kelangkaan ${round1(shortage)} rb unit. Sebagian pembeli diuntungkan harga rendah, namun volume transaksi turun dan menimbulkan DWL Rp ${round1(dwl)} jt.`;
  } else if (status === "HPP Mengikat & Surplus Pasokan") {
    policySummary = `Harga dasar Rp ${round1(pSeller)} rb melampaui ekuilibrium Rp ${round1(p0)} rb sehingga produsen menawarkan ${round1(surplus)} rb unit melebihi permintaan pasar. Transaksi turun ke ${round1(qTraded)} rb unit dengan DWL Rp ${round1(dwl)} jt.`;
  } else if (status === "Intervensi Pajak & Deadweight Loss") {
    policySummary = `Pajak spesifik Rp ${round1(t)} rb/unit menghasilkan penerimaan Rp ${round1(gov)} jt dan DWL Rp ${round1(dwl)} jt. Konsumen menanggung ${consumerTaxBurdenSharePct}% beban pajak dan produsen ${producerTaxBurdenSharePct}%, terlepas dari siapa yang memungut secara hukum.`;
  } else if (status === "Subsidi Harga & Beban Fiskal") {
    policySummary = `Subsidi Rp ${round1(Math.abs(t))} rb/unit mendorong volume ke ${round1(qTraded)} rb unit, tetapi membebani anggaran Rp ${round1(Math.abs(gov))} jt — lebih besar dari tambahan surplus konsumen dan produsen sehingga muncul DWL Rp ${round1(dwl)} jt.`;
  } else {
    policySummary = `Pasar berada di titik keseimbangan kompetitif (P₀ = Rp ${round1(p0)} rb, Q₀ = ${round1(q0)} rb unit). Tidak ada hambatan pajak maupun kontrol harga sehingga kesejahteraan sosial mencapai maksimum tanpa DWL.`;
  }

  const welfareTable: MarketWelfareRow[] = [
    {
      metric: "Surplus Konsumen (CS)",
      baseline: round1(cs0),
      current: round1(cs),
      delta: round1(cs - cs0),
      unit: "jt Rp",
      note: "Area di bawah kurva permintaan dan di atas harga pembeli.",
    },
    {
      metric: "Surplus Produsen (PS)",
      baseline: round1(ps0),
      current: round1(ps),
      delta: round1(ps - ps0),
      unit: "jt Rp",
      note: "Area di atas kurva penawaran dan di bawah harga penjual.",
    },
    {
      metric: t < 0 ? "Beban Subsidi Pemerintah (GR)" : "Penerimaan Pajak (GR)",
      baseline: 0,
      current: round1(gov),
      delta: round1(gov),
      unit: "jt Rp",
      note: t < 0 ? "Pengeluaran fiskal subsidi per unit × volume." : "Tarif pajak spesifik × volume transaksi.",
    },
    {
      metric: "Deadweight Loss (DWL)",
      baseline: 0,
      current: round1(dwl),
      delta: round1(dwl),
      unit: "jt Rp",
      note: "Hilangnya transaksi saling menguntungkan akibat distorsi harga.",
    },
    {
      metric: "Total Kesejahteraan Sosial (CS+PS+GR)",
      baseline: round1(ts0),
      current: round1(totalSurplus),
      delta: round1(totalSurplus - ts0),
      unit: "jt Rp",
      note: "Selalu memenuhi identitas CS + PS + GR + DWL = TS₀.",
    },
  ];

  return {
    effectiveA: round1(A),
    effectiveC: round1(C),
    slopeB: b,
    slopeD: d,
    qMaxPlot,
    pMaxPlot,
    p0KIdr: round1(p0),
    q0KUnits: round1(q0),
    cs0MIdr: round1(cs0),
    ps0MIdr: round1(ps0),
    ts0MIdr: round1(ts0),
    pBuyerKIdr: round1(pBuyer),
    pSellerKIdr: round1(pSeller),
    qTradedKUnits: round1(qTraded),
    qDemandedAtPrice: round1(qDem),
    qSuppliedAtPrice: round1(qSup),
    shortageKUnits: round1(shortage),
    surplusKUnits: round1(surplus),
    isControlBinding,
    consumerSurplusMIdr: round1(cs),
    producerSurplusMIdr: round1(ps),
    govBalanceMIdr: round1(gov),
    deadweightLossMIdr: round1(dwl),
    totalSurplusMIdr: round1(totalSurplus),
    consumerTaxBurdenSharePct,
    producerTaxBurdenSharePct,
    consumerBurdenPerUnitKIdr,
    producerBurdenPerUnitKIdr,
    demandElasticityAtEq,
    supplyElasticityAtEq,
    status,
    policySummary,
    curves,
    polygons: {
      cs: {
        name: "Surplus Konsumen",
        color: "rgba(0, 107, 162, 0.2)",
        points: csPoints,
      },
      ps: {
        name: "Surplus Produsen",
        color: "rgba(20, 108, 67, 0.2)",
        points: psPoints,
      },
      gov: govPolygon,
      dwl: dwlPolygon,
    },
    welfareTable,
  };
}

export function buildLafferTaxSweep(
  baseParams: MarketEquilibriumParams
): LafferTaxSweepPoint[] {
  const taxes = [0, 10, 20, 30, 40, 50, 60, 75, 90, 105, 120];
  return taxes.map((tax) => {
    const sim = runMarketEquilibriumSimulation({
      ...baseParams,
      controlMode: "none",
      unitTaxKIdr: tax,
    });
    // Compute exact revenue even beyond slider cap for full Laffer arc
    const qExact = Math.max(
      0,
      (sim.effectiveA - sim.effectiveC - tax) / (sim.slopeB + sim.slopeD)
    );
    const rev = round1(qExact * tax);
    const q0 = (sim.effectiveA - sim.effectiveC) / (sim.slopeB + sim.slopeD);
    const dwl = round1(0.5 * tax * Math.max(0, q0 - qExact));
    return {
      unitTaxKIdr: tax,
      govRevenueMIdr: rev,
      deadweightLossMIdr: dwl,
      qTradedKUnits: round1(qExact),
    };
  });
}

export function buildElasticityIncidenceSweep(
  baseParams: MarketEquilibriumParams
): ElasticityIncidenceSweepPoint[] {
  const idxs = [15, 25, 35, 45, 55, 65, 75, 85, 95];
  const refTax = baseParams.unitTaxKIdr > 5 ? baseParams.unitTaxKIdr : 24;
  return idxs.map((idx) => {
    const sim = runMarketEquilibriumSimulation({
      ...baseParams,
      controlMode: "none",
      unitTaxKIdr: refTax,
      demandElasticityIdx: idx,
    });
    return {
      demandElasticityIdx: idx,
      consumerBurdenSharePct: sim.consumerTaxBurdenSharePct,
      producerBurdenSharePct: sim.producerTaxBurdenSharePct,
      deadweightLossMIdr: sim.deadweightLossMIdr,
    };
  });
}

export function buildPriceControlSweep(
  baseParams: MarketEquilibriumParams
): PriceControlSweepPoint[] {
  const prices = [30, 40, 50, 60, 70, 80, 90, 100, 110, 120, 130];
  const baseline = runMarketEquilibriumSimulation({
    ...baseParams,
    controlMode: "none",
    unitTaxKIdr: 0,
  });
  return prices.map((price) => {
    const mode: PriceControlMode = price < baseline.p0KIdr ? "ceiling" : "floor";
    const sim = runMarketEquilibriumSimulation({
      ...baseParams,
      unitTaxKIdr: 0,
      controlMode: mode,
      priceCeilingKIdr: price,
      priceFloorKIdr: price,
    });
    return {
      controlPriceKIdr: price,
      shortageKUnits: sim.shortageKUnits,
      surplusKUnits: sim.surplusKUnits,
      deadweightLossMIdr: sim.deadweightLossMIdr,
      qTradedKUnits: sim.qTradedKUnits,
    };
  });
}

export function loadSavedMarketScenarios(): SavedMarketScenario[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_MARKET_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveMarketScenario(
  name: string,
  activeCase: MarketCaseStudy,
  params: MarketEquilibriumParams,
  result: MarketEquilibriumResult
): SavedMarketScenario[] {
  const existing = loadSavedMarketScenarios();
  const nextItem: SavedMarketScenario = {
    id: `mkt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name,
    caseId: activeCase.id,
    caseLabel: activeCase.shortLabel,
    params: { ...params },
    qTradedKUnits: result.qTradedKUnits,
    pBuyerKIdr: result.pBuyerKIdr,
    deadweightLossMIdr: result.deadweightLossMIdr,
    govBalanceMIdr: result.govBalanceMIdr,
    status: result.status,
    createdAt: new Date().toISOString(),
  };
  const updated = [nextItem, ...existing].slice(0, 6);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_MARKET_KEY, JSON.stringify(updated));
    } catch {
      // ignore storage errors
    }
  }
  return updated;
}

export function deleteMarketScenario(id: string): SavedMarketScenario[] {
  const next = loadSavedMarketScenarios().filter((s) => s.id !== id);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_MARKET_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }
  return next;
}

export function clearMarketScenarios(): SavedMarketScenario[] {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(STORAGE_MARKET_KEY);
    } catch {
      // ignore storage errors
    }
  }
  return [];
}
