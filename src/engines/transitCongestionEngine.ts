export interface TransitCongestionParams {
  congestionChargeFee: number; // 0 - 80 rb Rp/hr tarif jalan berbayar elektronik (ERP)
  roadCapacityExpansionIdx: number; // 20 - 95 poin ekspansi kapasitas lajur jalan raya & tol dalam kota
  inducedDemandElasticity: number; // 0.1 - 1.2 rasio elastisitas permintaan perjalanan terpicu (induced demand)
  transitFrequencyIdx: number; // 15 - 95 poin frekuensi & keandalan armada BRT/MRT/KRL
  transitFareSubsidyPct: number; // 0 - 85 % subsidi tarif angkutan massal terintegrasi (PSO)
  lastMileConnectivityIdx: number; // 15 - 95 poin kualitas feeder, trotoar & integrasi last-mile
  parkingFeePricingIdx: number; // 10 - 95 poin disinsentif tarif parkir komersial & pusat kota (CBD)
  erpRevenueRecycleToTransitPct: number; // 0 - 100 % porsi pendapatan ERP yang didaur ulang ke transit
  urbanCommuteDemandIdx: number; // 30 - 98 poin tekanan populasi & konsentrasi kerja metropolitan
  vehicleTaxFuelPriceIdx: number; // 15 - 95 poin pajak kendaraan progresif, kuota COE & harga BBM pasar
}

export type TransitMobilityStatus =
  | "Mobilitas Berkelanjutan & Efek Mohring"
  | "Transisi Moderat & Integrasi Bertahap"
  | "Jebakan Induced Demand (Ekspansi Jalan)"
  | "Kemacetan Kronis & Polusi Urban";

export type CommuterModeId =
  | "private_car"
  | "motorcycle_ojol"
  | "brt_bus"
  | "mrt_rail";

export interface TransitModeBreakdown {
  modeId: CommuterModeId;
  label: string;
  description: string;
  modeSharePct: number;
  avgTripCostKIdr: number;
  avgSpeedKmh: number;
  avgCommuteMin: number;
  policyNote: string;
}

export interface TransitTimelinePoint {
  year: number;
  label: string;
  transitModeSharePct: number;
  noErpTransitSharePct: number;
  avgCommuteMinutes: number;
  noErpCommuteMinutes: number;
  urbanEmissionIdx: number;
  noErpEmissionIdx: number;
  roadVcRatio: number;
}

export interface TransitCongestionResult {
  transitModeSharePct: number;
  avgCommuteMinutes: number;
  congestionLossPctGdp: number;
  roadVcRatio: number;
  erpFiscalNetTrillionIdr: number;
  erpGrossRevenueTrillionIdr: number;
  urbanEmissionIdx: number;
  mohringWaitSavingMin: number;
  effectiveTransitFrequencyIdx: number;
  privateVsSocialCostGapPct: number;
  mobilityStatus: TransitMobilityStatus;
  modes: TransitModeBreakdown[];
  timeline: TransitTimelinePoint[];
  policySummary: string;
}

export interface TransitCaseStudy {
  id: string;
  shortLabel: string;
  episode: string;
  categoryTag: string;
  period: string;
  contextSummary: string;
  structuralLesson: string;
  defaultParams: TransitCongestionParams;
}

export interface TransitPreset {
  id: string;
  label: string;
  description: string;
  params: TransitCongestionParams;
}

export interface SavedTransitScenario {
  id: string;
  name: string;
  caseId: string;
  caseLabel: string;
  params: TransitCongestionParams;
  transitModeSharePct: number;
  avgCommuteMinutes: number;
  congestionLossPctGdp: number;
  roadVcRatio: number;
  mobilityStatus: TransitMobilityStatus;
  createdAt: string;
}

export interface ErpPricingSweepPoint {
  congestionChargeFee: number;
  avgCommuteMinutes: number;
  congestionLossPctGdp: number;
  roadVcRatio: number;
  erpGrossRevenueTrillionIdr: number;
  transitModeSharePct: number;
}

export interface MohringFrequencySweepPoint {
  transitFrequencyIdx: number;
  shareWithErpPct: number;
  shareNoErpPct: number;
  waitSavingWithErpMin: number;
  waitSavingNoErpMin: number;
}

export interface InducedDemandSweepPoint {
  roadCapacityExpansionIdx: number;
  vcLowElasticity: number;
  vcHighElasticity: number;
  commuteLowElasticityMin: number;
  commuteHighElasticityMin: number;
}

const STORAGE_TRANSIT_KEY = "ei_transit_congestion_scenarios_v1";

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export const DEFAULT_TRANSIT_PARAMS: TransitCongestionParams = {
  congestionChargeFee: 10,
  roadCapacityExpansionIdx: 58,
  inducedDemandElasticity: 0.75,
  transitFrequencyIdx: 56,
  transitFareSubsidyPct: 48,
  lastMileConnectivityIdx: 42,
  parkingFeePricingIdx: 30,
  erpRevenueRecycleToTransitPct: 60,
  urbanCommuteDemandIdx: 84,
  vehicleTaxFuelPriceIdx: 38,
};

export const TRANSIT_PRESETS: TransitPreset[] = [
  {
    id: "erp_mrt_mohring",
    label: "Integrasi ERP & MRT Efek Mohring",
    description:
      "Tarif ERP 50 rb Rp/hr dengan daur ulang 95% ke frekuensi MRT/BRT dan feeder 86 poin memicu siklus efek Mohring serta menurunkan kemacetan tajam.",
    params: {
      congestionChargeFee: 50,
      roadCapacityExpansionIdx: 35,
      inducedDemandElasticity: 0.35,
      transitFrequencyIdx: 88,
      transitFareSubsidyPct: 58,
      lastMileConnectivityIdx: 86,
      parkingFeePricingIdx: 80,
      erpRevenueRecycleToTransitPct: 95,
      urbanCommuteDemandIdx: 76,
      vehicleTaxFuelPriceIdx: 76,
    },
  },
  {
    id: "road_expansion_trap",
    label: "Jebakan Pelebaran Jalan Tanpa ERP",
    description:
      "Ekspansi kapasitas jalan 90 poin tanpa jalan berbayar di tengah elastisitas induced demand 1.05 mengundang arus kendaraan baru hingga V/C kembali padat.",
    params: {
      congestionChargeFee: 0,
      roadCapacityExpansionIdx: 90,
      inducedDemandElasticity: 1.05,
      transitFrequencyIdx: 36,
      transitFareSubsidyPct: 22,
      lastMileConnectivityIdx: 28,
      parkingFeePricingIdx: 20,
      erpRevenueRecycleToTransitPct: 15,
      urbanCommuteDemandIdx: 82,
      vehicleTaxFuelPriceIdx: 28,
    },
  },
  {
    id: "subsidy_no_feeder",
    label: "Subsidi Tarif Massal Tanpa Akses Feeder",
    description:
      "Subsidi PSO sangat tinggi (78%), tetapi konektivitas last-mile lemah (24 poin) dan tanpa tarif parkir/ERP sehingga transisi moda berjalan lambat.",
    params: {
      congestionChargeFee: 12,
      roadCapacityExpansionIdx: 50,
      inducedDemandElasticity: 0.65,
      transitFrequencyIdx: 58,
      transitFareSubsidyPct: 78,
      lastMileConnectivityIdx: 24,
      parkingFeePricingIdx: 32,
      erpRevenueRecycleToTransitPct: 50,
      urbanCommuteDemandIdx: 74,
      vehicleTaxFuelPriceIdx: 42,
    },
  },
  {
    id: "chronic_gridlock",
    label: "Kemacetan Kronis & Polusi Urban",
    description:
      "Tekanan komuter sangat tinggi (94 poin), tanpa ERP, parkir murah, serta minim armada BRT/MRT memicu rasio V/C melampaui kapasitas dan kerugian PDRB besar.",
    params: {
      congestionChargeFee: 0,
      roadCapacityExpansionIdx: 38,
      inducedDemandElasticity: 0.95,
      transitFrequencyIdx: 22,
      transitFareSubsidyPct: 15,
      lastMileConnectivityIdx: 20,
      parkingFeePricingIdx: 15,
      erpRevenueRecycleToTransitPct: 10,
      urbanCommuteDemandIdx: 94,
      vehicleTaxFuelPriceIdx: 20,
    },
  },
];

export const TRANSIT_CASE_STUDIES: TransitCaseStudy[] = [
  {
    id: "idn_jkt_erp_tj",
    shortLabel: "RI Jakarta ERP & MRT",
    episode: "Jakarta — TransJakarta, MRT/KRL Jabodetabek & Rencana ERP",
    categoryTag: "Studi Kasus Indonesia",
    period: "2019–2025",
    contextSummary:
      "Koridor BRT TransJakarta terpanjang di dunia bersama MRT Fase 1 dan KRL Jabodetabek masih menghadapi kepadatan kendaraan pribadi karena rencana jalan berbayar elektronik (ERP) dan tarif parkir disinsentif belum berlaku penuh.",
    structuralLesson:
      "Integrasi tarif PSO perlu dipasangkan dengan penetapan harga kemacetan Pigouvian dan penguatan feeder last-mile agar pergeseran dari mobil/motor benar-benar menekan rasio V/C.",
    defaultParams: { ...DEFAULT_TRANSIT_PARAMS },
  },
  {
    id: "idn_bandung_sby_sprawl",
    shortLabel: "RI Bandung & Surabaya",
    episode: "Bandung & Surabaya — Urban Sprawl, Motorisasi & Minim Feeder",
    categoryTag: "Studi Kasus Indonesia",
    period: "2018–2025",
    contextSummary:
      "Pertumbuhan permukiman melebar (urban sprawl) di Bandung Raya dan Gerbangkertosusila dengan frekuensi angkutan massal terbatas mendorong ketergantungan tinggi pada sepeda motor dan ojek daring.",
    structuralLesson:
      "Tanpa jaringan BRT/rel berkapasitas tinggi dan pembatasan parkir CBD, pelebaran jalan arteri cepat habis terisi oleh induced demand sepeda motor dan mobil.",
    defaultParams: {
      congestionChargeFee: 0,
      roadCapacityExpansionIdx: 62,
      inducedDemandElasticity: 0.9,
      transitFrequencyIdx: 30,
      transitFareSubsidyPct: 26,
      lastMileConnectivityIdx: 25,
      parkingFeePricingIdx: 18,
      erpRevenueRecycleToTransitPct: 20,
      urbanCommuteDemandIdx: 78,
      vehicleTaxFuelPriceIdx: 28,
    },
  },
  {
    id: "sgp_erp_coe",
    shortLabel: "Singapura ERP & COE",
    episode: "Singapura — Electronic Road Pricing (ERP) Dinamis & Kuota COE",
    categoryTag: "Benchmark Global",
    period: "1998–2025",
    contextSummary:
      "Singapura memadukan pengendalian kepemilikan kendaraan (Certificate of Entitlement/COE), tarif ERP berbasis kepadatan real-time, serta jaringan MRT dan bus berfrekuensi tinggi dengan konektivitas pejalan kaki yang padat.",
    structuralLesson:
      "Kombinasi pajak akses jalan Pigouvian dan pasokan MRT yang andal menciptakan efek Mohring kuat sehingga pangsa angkutan massal jam sibuk melampaui 65%.",
    defaultParams: {
      congestionChargeFee: 68,
      roadCapacityExpansionIdx: 32,
      inducedDemandElasticity: 0.25,
      transitFrequencyIdx: 92,
      transitFareSubsidyPct: 40,
      lastMileConnectivityIdx: 90,
      parkingFeePricingIdx: 88,
      erpRevenueRecycleToTransitPct: 92,
      urbanCommuteDemandIdx: 80,
      vehicleTaxFuelPriceIdx: 92,
    },
  },
  {
    id: "lon_congestion_charge",
    shortLabel: "London Congestion Charge",
    episode: "London — Congestion Charge Zone & Reinvestasi Bus/Tube",
    categoryTag: "Benchmark Global",
    period: "2003–2025",
    contextSummary:
      "Otoritas Transport for London (TfL) mengenakan biaya masuk zona pusat kota dan secara hukum mewajibkan surplus pendapatan bersih didaur ulang ke peningkatan layanan bus dan pemeliharaan jaringan Underground.",
    structuralLesson:
      "Kewajiban earmarking pendapatan ERP ke transportasi publik meningkatkan legitimasi politik sekaligus mempercepat penurunan waktu tempuh dan emisi karbon CBD.",
    defaultParams: {
      congestionChargeFee: 56,
      roadCapacityExpansionIdx: 28,
      inducedDemandElasticity: 0.3,
      transitFrequencyIdx: 86,
      transitFareSubsidyPct: 46,
      lastMileConnectivityIdx: 82,
      parkingFeePricingIdx: 84,
      erpRevenueRecycleToTransitPct: 95,
      urbanCommuteDemandIdx: 78,
      vehicleTaxFuelPriceIdx: 74,
    },
  },
  {
    id: "sto_stockholm_trial",
    shortLabel: "Stockholm Jalan Berbayar",
    episode: "Stockholm — Uji Coba Jalan Berbayar & Referendum Publik",
    categoryTag: "Benchmark Global",
    period: "2006–2025",
    contextSummary:
      "Sebelum menjadi permanen melalui referendum, Stockholm menjalankan uji coba pajak kemacetan selama 7 bulan disertai tambahan bus ekspres yang langsung memangkas lalu lintas masuk kota sekitar 20%.",
    structuralLesson:
      "Bukti empiris perbaikan kecepatan dan perluasan layanan transit sebelum pemungutan suara mampu membalik persepsi publik dari menolak menjadi mendukung jalan berbayar.",
    defaultParams: {
      congestionChargeFee: 44,
      roadCapacityExpansionIdx: 30,
      inducedDemandElasticity: 0.28,
      transitFrequencyIdx: 82,
      transitFareSubsidyPct: 50,
      lastMileConnectivityIdx: 80,
      parkingFeePricingIdx: 72,
      erpRevenueRecycleToTransitPct: 88,
      urbanCommuteDemandIdx: 64,
      vehicleTaxFuelPriceIdx: 72,
    },
  },
  {
    id: "bog_transmilenio_brt",
    shortLabel: "Bogotá TransMilenio",
    episode: "Bogotá — Koridor BRT TransMilenio, Jalur Sepeda & Pico y Placa",
    categoryTag: "Benchmark Global",
    period: "2000–2025",
    contextSummary:
      "Bogotá membuktikan bahwa sistem BRT berjalur khusus dengan stasiun terintegrasi dan pembatasan kendaraan dapat mengangkat mobilitas warga berpendapatan menengah-bawah dengan biaya investasi jauh di bawah kereta bawah tanah.",
    structuralLesson:
      "BRT berprioritas lajur adalah solusi transisi cepat, tetapi tetap memerlukan pembaruan armada dan integrasi pengumpan agar tidak melambat saat kapasitas koridor penuh.",
    defaultParams: {
      congestionChargeFee: 20,
      roadCapacityExpansionIdx: 36,
      inducedDemandElasticity: 0.55,
      transitFrequencyIdx: 76,
      transitFareSubsidyPct: 54,
      lastMileConnectivityIdx: 70,
      parkingFeePricingIdx: 48,
      erpRevenueRecycleToTransitPct: 75,
      urbanCommuteDemandIdx: 76,
      vehicleTaxFuelPriceIdx: 50,
    },
  },
];

export function runTransitCongestionSimulation(
  rawParams: TransitCongestionParams
): TransitCongestionResult {
  const p: TransitCongestionParams = {
    congestionChargeFee: clamp(rawParams.congestionChargeFee, 0, 80),
    roadCapacityExpansionIdx: clamp(rawParams.roadCapacityExpansionIdx, 20, 95),
    inducedDemandElasticity: clamp(rawParams.inducedDemandElasticity, 0.1, 1.2),
    transitFrequencyIdx: clamp(rawParams.transitFrequencyIdx, 15, 95),
    transitFareSubsidyPct: clamp(rawParams.transitFareSubsidyPct, 0, 85),
    lastMileConnectivityIdx: clamp(rawParams.lastMileConnectivityIdx, 15, 95),
    parkingFeePricingIdx: clamp(rawParams.parkingFeePricingIdx, 10, 95),
    erpRevenueRecycleToTransitPct: clamp(
      rawParams.erpRevenueRecycleToTransitPct,
      0,
      100
    ),
    urbanCommuteDemandIdx: clamp(rawParams.urbanCommuteDemandIdx, 30, 98),
    vehicleTaxFuelPriceIdx: clamp(rawParams.vehicleTaxFuelPriceIdx, 15, 95),
  };

  // 1. Pigouvian ERP Revenue Recycling Boost to Effective Transit Quality
  const recycleRatio = p.erpRevenueRecycleToTransitPct / 100;
  const erpBoostPotential = (p.congestionChargeFee / 80) * recycleRatio;
  const effectiveTransitFrequencyIdx = round1(
    clamp(p.transitFrequencyIdx + erpBoostPotential * 26, 15, 100)
  );
  const effectiveLastMileIdx = clamp(
    p.lastMileConnectivityIdx + erpBoostPotential * 16,
    15,
    100
  );

  // 2. Multinomial Logit Mode Choice Across 4 Commuter Modes
  // Generalized disutility scaled so real metro shares span ~12%–75% transit without saturating clamps
  const carPricePenalty =
    p.congestionChargeFee * 0.0155 +
    p.parkingFeePricingIdx * 0.0085 +
    p.vehicleTaxFuelPriceIdx * 0.006;
  const motoPricePenalty =
    p.congestionChargeFee * 0.0065 +
    p.parkingFeePricingIdx * 0.004 +
    p.vehicleTaxFuelPriceIdx * 0.0042;

  // Subsidy reduces out-of-pocket transit fare; frequency + last-mile reduce access/wait penalty
  const transitServiceUtility =
    (effectiveTransitFrequencyIdx - 50) * 0.014 +
    (effectiveLastMileIdx - 50) * 0.0115 +
    (p.transitFareSubsidyPct - 40) * 0.0065;

  // Induced demand from road expansion increases private car attractiveness slightly
  const roadCarBonus =
    ((p.roadCapacityExpansionIdx - 45) / 50) *
    0.22 *
    (0.5 + 0.5 * p.inducedDemandElasticity);

  const roughPush =
    p.urbanCommuteDemandIdx * 0.008 -
    p.congestionChargeFee * 0.006 -
    p.parkingFeePricingIdx * 0.003;

  const uCar =
    0.72 + roadCarBonus - carPricePenalty - Math.max(0, roughPush) * 0.14;
  const uMoto =
    0.92 + roadCarBonus * 0.42 - motoPricePenalty - transitServiceUtility * 0.06;
  const uBrt =
    -0.02 +
    transitServiceUtility * 0.92 +
    (p.lastMileConnectivityIdx - 45) * 0.004 +
    (p.congestionChargeFee / 80) * 0.22;
  const uMrt =
    -0.28 +
    transitServiceUtility * 1.08 +
    (effectiveTransitFrequencyIdx - 45) * 0.007 +
    (p.congestionChargeFee / 80) * 0.28;

  const maxU = Math.max(uCar, uMoto, uBrt, uMrt);
  const eCar = Math.exp(uCar - maxU);
  const eMoto = Math.exp(uMoto - maxU);
  const eBrt = Math.exp(uBrt - maxU);
  const eMrt = Math.exp(uMrt - maxU);
  const sumE = eCar + eMoto + eBrt + eMrt;

  let carShare = (eCar / sumE) * 100;
  let motoShare = (eMoto / sumE) * 100;
  let brtShare = (eBrt / sumE) * 100;
  let mrtShare = (eMrt / sumE) * 100;

  // Mohring virtuous cycle: higher transit ridership justifies higher headway & saves more wait time
  const preTransitShare = brtShare + mrtShare;
  const mohringRidershipMultiplier = 0.65 + (preTransitShare / 100) * 0.95;
  const mohringWaitSavingMin = round1(
    clamp(
      ((effectiveTransitFrequencyIdx - 12) / 88) *
        16.5 *
        mohringRidershipMultiplier,
      0.5,
      24.0
    )
  );

  // Small second-round feedback of Mohring wait-time saving into BRT/MRT shares
  const mohringShift = Math.min(8.5, mohringWaitSavingMin * 0.28);
  const shiftFromCar =
    mohringShift * (carShare / Math.max(1, carShare + motoShare));
  const shiftFromMoto = mohringShift - shiftFromCar;
  carShare = clamp(carShare - shiftFromCar, 6, 80);
  motoShare = clamp(motoShare - shiftFromMoto, 6, 78);
  brtShare = clamp(brtShare + mohringShift * 0.46, 4, 58);
  mrtShare = clamp(mrtShare + mohringShift * 0.54, 3, 62);

  // Normalize to exact 100.0%
  const rawTotal = carShare + motoShare + brtShare + mrtShare;
  const rCar = round1((carShare / rawTotal) * 100);
  const rMoto = round1((motoShare / rawTotal) * 100);
  const rBrt = round1((brtShare / rawTotal) * 100);
  const rMrt = round1(clamp(100 - rCar - rMoto - rBrt, 1, 90));
  const transitModeSharePct = round1(rBrt + rMrt);

  // 3. Road Volume-to-Capacity (V/C) & Induced Demand Paradox
  // Effective road capacity expands with roadCapacityExpansionIdx
  const roadCapacityUnits = 62 + (p.roadCapacityExpansionIdx - 20) * 0.68;

  // Private road demand uses passenger-car-equivalent (PCE): car = 1.0, moto = 0.52, brt = 0.14
  const pceShare = rCar * 1.0 + rMoto * 0.52 + rBrt * 0.14;
  const baseRoadVolume =
    (p.urbanCommuteDemandIdx / 100) * (pceShare / 46) * 86;

  // Induced demand: expanding roads invites latent VKT unless dampened by ERP / parking / fuel taxes
  const pricingDampener = clamp(
    1 -
      (p.congestionChargeFee / 80) * 0.46 -
      (p.parkingFeePricingIdx / 100) * 0.18 -
      (p.vehicleTaxFuelPriceIdx / 100) * 0.14,
    0.25,
    1.0
  );
  const capacityGrowth = Math.max(0, p.roadCapacityExpansionIdx - 20);
  const inducedVolumeUnits =
    capacityGrowth *
    0.78 *
    p.inducedDemandElasticity *
    pricingDampener *
    (p.urbanCommuteDemandIdx / 80);

  const roadVcRatio = round2(
    clamp((baseRoadVolume + inducedVolumeUnits) / roadCapacityUnits, 0.35, 1.48)
  );

  // 4. BPR Non-Linear Travel Delay Function: t = t0 * (1 + alpha * (V/C)^beta)
  const bprMultiplier = 1 + 0.46 * Math.pow(roadVcRatio, 3.1);
  const roadFreeFlowMin = 24;
  const carCommuteMin = round1(clamp(roadFreeFlowMin * bprMultiplier, 22, 118));
  const motoCommuteMin = round1(
    clamp(21 * (1 + 0.3 * Math.pow(roadVcRatio, 2.75)), 20, 96)
  );
  // Dedicated lane BRT slightly insulated from congestion; MRT completely grade-separated
  const brtCommuteMin = round1(
    clamp(
      34 + Math.max(0, roadVcRatio - 0.65) * 20 - mohringWaitSavingMin * 0.55 - (effectiveLastMileIdx - 40) * 0.08,
      21,
      78
    )
  );
  const mrtCommuteMin = round1(
    clamp(
      31 - mohringWaitSavingMin * 0.68 - (effectiveLastMileIdx - 40) * 0.1,
      17,
      58
    )
  );

  const avgCommuteMinutes = round1(
    (rCar * carCommuteMin +
      rMoto * motoCommuteMin +
      rBrt * brtCommuteMin +
      rMrt * mrtCommuteMin) /
      100
  );

  // 5. Economic Congestion Loss (% PDRB) & Private vs Social Cost Gap
  const excessDelayRatio = Math.max(0, roadVcRatio - 0.52);
  const privateTrafficWeight = clamp((rCar + rMoto * 0.52) / 100, 0.15, 0.96);
  const congestionLossPctGdp = round2(
    clamp(
      (0.32 + Math.pow(excessDelayRatio, 1.65) * 5.8) *
        (0.55 + privateTrafficWeight * 0.9),
      0.25,
      6.4
    )
  );

  // Marginal external cost vs private cost gap shrinks when Pigouvian ERP is imposed
  const unpricedExternalityGap = clamp(
    Math.pow(Math.max(0, roadVcRatio - 0.45), 1.4) * 62 -
      p.congestionChargeFee * 0.58 -
      p.parkingFeePricingIdx * 0.18,
    4,
    88
  );
  const privateVsSocialCostGapPct = round1(unpricedExternalityGap);

  // 6. ERP Gross Revenue & Net Fiscal Balance (Trillion IDR / year for metro scale)
  const dailyChargedTripsM =
    (p.urbanCommuteDemandIdx / 85) * 1.45 * ((rCar * 1.0 + rMoto * 0.22) / 48);
  const erpGrossRevenueTrillionIdr = round2(
    clamp((dailyChargedTripsM * p.congestionChargeFee * 260) / 1000, 0, 28)
  );
  const parkingAndTaxUplift =
    (p.parkingFeePricingIdx / 100) * 3.8 + (p.vehicleTaxFuelPriceIdx / 100) * 2.9;
  const psoSubsidyCost =
    (p.transitFareSubsidyPct / 100) *
    (3.2 + (transitModeSharePct / 100) * 5.4);
  const transitCapexOpex = (effectiveTransitFrequencyIdx / 100) * 3.6;
  const roadExpansionCost = ((p.roadCapacityExpansionIdx - 20) / 75) * 4.4;

  const erpFiscalNetTrillionIdr = round2(
    clamp(
      erpGrossRevenueTrillionIdr +
        parkingAndTaxUplift -
        psoSubsidyCost -
        transitCapexOpex -
        roadExpansionCost,
      -12.5,
      24.0
    )
  );

  // 7. Urban Transport Emission Index (0-100, lower is cleaner)
  const urbanEmissionIdx = round1(
    clamp(
      14 +
        rCar * 0.72 +
        rMoto * 0.42 +
        rBrt * 0.16 +
        rMrt * 0.04 +
        Math.max(0, roadVcRatio - 0.65) * 28 -
        (p.vehicleTaxFuelPriceIdx / 100) * 6,
      12,
      98
    )
  );

  // 8. 4 Commuter Modes Table Breakdown
  const tripDistKm = 14.5;
  const rawModes: TransitModeBreakdown[] = [
    {
      modeId: "private_car",
      label: "Mobil Pribadi",
      description:
        "Menyita ruang jalan paling besar (PCE 1,0) dan memicu eksternalitas kemacetan utama.",
      modeSharePct: rCar,
      avgTripCostKIdr: round1(
        22 +
          p.congestionChargeFee * 0.95 +
          p.parkingFeePricingIdx * 0.42 +
          p.vehicleTaxFuelPriceIdx * 0.25 +
          Math.max(0, roadVcRatio - 0.7) * 14
      ),
      avgSpeedKmh: round1((tripDistKm / carCommuteMin) * 60),
      avgCommuteMin: carCommuteMin,
      policyNote:
        "Sasaran utama pajak kemacetan Pigouvian (ERP) dan tarif parkir disinsentif CBD.",
    },
    {
      modeId: "motorcycle_ojol",
      label: "Sepeda Motor & Ojek Daring",
      description:
        "Fleksibel di gang sempit dan biaya murah, namun rentan risiko kecelakaan serta polusi.",
      modeSharePct: rMoto,
      avgTripCostKIdr: round1(
        11 +
          p.congestionChargeFee * 0.28 +
          p.parkingFeePricingIdx * 0.16 +
          p.vehicleTaxFuelPriceIdx * 0.14
      ),
      avgSpeedKmh: round1((tripDistKm / motoCommuteMin) * 60),
      avgCommuteMin: motoCommuteMin,
      policyNote:
        "Sangat responsif terhadap konektivitas feeder last-mile untuk berpindah ke BRT/KRL.",
    },
    {
      modeId: "brt_bus",
      label: "BRT / TransJakarta & Bus Feeder",
      description:
        "Kapasitas koridor menengah dengan efisiensi biaya investasi tinggi dibanding rel bawah tanah.",
      modeSharePct: rBrt,
      avgTripCostKIdr: round1(
        clamp(9.5 * (1 - (p.transitFareSubsidyPct / 100) * 0.72), 2.5, 11)
      ),
      avgSpeedKmh: round1((tripDistKm / brtCommuteMin) * 60),
      avgCommuteMin: brtCommuteMin,
      policyNote:
        "Sterilisasi lajur khusus menjaga kecepatan tetap stabil meski jalan reguler macet.",
    },
    {
      modeId: "mrt_rail",
      label: "KRL / MRT / LRT",
      description:
        "Moda berkapasitas massal bebas hambatan jalan raya dengan emisi per penumpang terendah.",
      modeSharePct: rMrt,
      avgTripCostKIdr: round1(
        clamp(15 * (1 - (p.transitFareSubsidyPct / 100) * 0.68), 4.0, 16)
      ),
      avgSpeedKmh: round1((tripDistKm / mrtCommuteMin) * 60),
      avgCommuteMin: mrtCommuteMin,
      policyNote:
        "Skala ekonomi Mohring paling kuat: lonjakan penumpang memangkas waktu tunggu headway.",
    },
  ];

  // 9. 10-Year Dynamic Trajectory (Active Policy vs No-ERP Baseline)
  const timeline: TransitTimelinePoint[] = [];
  for (let y = 1; y <= 10; y++) {
    const tNorm = (y - 1) / 9;
    const transitRolloutFactor =
      tNorm *
      (erpBoostPotential * 14.5 +
        (effectiveTransitFrequencyIdx - 45) * 0.14 +
        (effectiveLastMileIdx - 40) * 0.1);
    const activeShare = round1(
      clamp(transitModeSharePct - 5.5 + transitRolloutFactor + tNorm * 5.5, 8, 86)
    );
    const activeVc = round2(
      clamp(
        roadVcRatio -
          tNorm * (erpBoostPotential * 0.28 + (p.congestionChargeFee / 80) * 0.12) +
          tNorm * Math.max(0, p.inducedDemandElasticity - 0.5) * 0.18,
        0.32,
        1.5
      )
    );
    const activeCommute = round1(
      clamp(
        avgCommuteMinutes + 2.5 - tNorm * (mohringWaitSavingMin * 0.42 + erpBoostPotential * 14) +
          Math.max(0, activeVc - roadVcRatio) * 28,
        19,
        108
      )
    );
    const activeEmission = round1(
      clamp(
        urbanEmissionIdx - tNorm * (transitRolloutFactor * 0.95 + (p.congestionChargeFee / 80) * 6),
        12,
        98
      )
    );

    const noErpShare = round1(
      clamp(transitModeSharePct - 6.0 - tNorm * 8.5, 7, 52)
    );
    const noErpCommute = round1(
      clamp(avgCommuteMinutes + 4.5 + tNorm * 19.5, 28, 118)
    );
    const noErpEmission = round1(
      clamp(urbanEmissionIdx + 3.5 + tNorm * 15.0, 22, 99)
    );

    timeline.push({
      year: y,
      label: `Thn ${y}`,
      transitModeSharePct: activeShare,
      noErpTransitSharePct: noErpShare,
      avgCommuteMinutes: activeCommute,
      noErpCommuteMinutes: noErpCommute,
      urbanEmissionIdx: activeEmission,
      noErpEmissionIdx: noErpEmission,
      roadVcRatio: activeVc,
    });
  }

  // 10. Mobility Regime Status Classification
  let mobilityStatus: TransitMobilityStatus;
  if (
    p.roadCapacityExpansionIdx >= 70 &&
    p.inducedDemandElasticity >= 0.7 &&
    p.congestionChargeFee <= 15
  ) {
    mobilityStatus = "Jebakan Induced Demand (Ekspansi Jalan)";
  } else if (
    transitModeSharePct >= 52 &&
    roadVcRatio <= 0.78 &&
    congestionLossPctGdp <= 1.7
  ) {
    mobilityStatus = "Mobilitas Berkelanjutan & Efek Mohring";
  } else if (
    roadVcRatio >= 0.98 ||
    congestionLossPctGdp >= 2.8 ||
    transitModeSharePct <= 24
  ) {
    mobilityStatus = "Kemacetan Kronis & Polusi Urban";
  } else {
    mobilityStatus = "Transisi Moderat & Integrasi Bertahap";
  }

  let policySummary: string;
  if (mobilityStatus === "Mobilitas Berkelanjutan & Efek Mohring") {
    policySummary =
      "Tarif ERP Pigouvian yang didaur ulang ke MRT/BRT dan feeder last-mile sukses menutup selisih biaya pribadi vs sosial, menjaga rasio V/C rendah, serta memicu efek Mohring yang memangkas waktu tunggu penumpang.";
  } else if (mobilityStatus === "Jebakan Induced Demand (Ekspansi Jalan)") {
    policySummary =
      "Pelebaran lajur jalan raya tanpa jalan berbayar di tengah elastisitas induced demand tinggi hanya mengundang volume kendaraan baru sehingga rasio V/C kembali padat dan anggaran modal terkuras.";
  } else if (mobilityStatus === "Kemacetan Kronis & Polusi Urban") {
    policySummary =
      "Dominasi kendaraan pribadi tanpa penetapan harga kemacetan dan lemahnya kapasitas angkutan massal mendorong rasio V/C melewati ambang jenuh BPR, memperparah kerugian PDRB dan emisi perkotaan.";
  } else {
    policySummary =
      "Integrasi subsidi dan layanan transit mulai bekerja, namun penguatan konektivitas last-mile, tarif parkir disinsentif, atau penerapan ERP bertahap diperlukan untuk mempercepat peralihan moda.";
  }

  return {
    transitModeSharePct,
    avgCommuteMinutes,
    congestionLossPctGdp,
    roadVcRatio,
    erpFiscalNetTrillionIdr,
    erpGrossRevenueTrillionIdr,
    urbanEmissionIdx,
    mohringWaitSavingMin,
    effectiveTransitFrequencyIdx,
    privateVsSocialCostGapPct,
    mobilityStatus,
    modes: rawModes,
    timeline,
    policySummary,
  };
}

export function buildErpPricingSweep(
  baseParams: TransitCongestionParams
): ErpPricingSweepPoint[] {
  const fees = [0, 10, 20, 30, 40, 50, 60, 70, 80];
  return fees.map((fee) => {
    const sim = runTransitCongestionSimulation({
      ...baseParams,
      congestionChargeFee: fee,
    });
    return {
      congestionChargeFee: fee,
      avgCommuteMinutes: sim.avgCommuteMinutes,
      congestionLossPctGdp: sim.congestionLossPctGdp,
      roadVcRatio: sim.roadVcRatio,
      erpGrossRevenueTrillionIdr: sim.erpGrossRevenueTrillionIdr,
      transitModeSharePct: sim.transitModeSharePct,
    };
  });
}

export function buildMohringFrequencySweep(
  baseParams: TransitCongestionParams
): MohringFrequencySweepPoint[] {
  const freqs = [15, 25, 35, 45, 55, 65, 75, 85, 95];
  return freqs.map((freq) => {
    const withErp = runTransitCongestionSimulation({
      ...baseParams,
      transitFrequencyIdx: freq,
      congestionChargeFee: Math.max(45, baseParams.congestionChargeFee),
    });
    const noErp = runTransitCongestionSimulation({
      ...baseParams,
      transitFrequencyIdx: freq,
      congestionChargeFee: 0,
    });
    return {
      transitFrequencyIdx: freq,
      shareWithErpPct: withErp.transitModeSharePct,
      shareNoErpPct: noErp.transitModeSharePct,
      waitSavingWithErpMin: withErp.mohringWaitSavingMin,
      waitSavingNoErpMin: noErp.mohringWaitSavingMin,
    };
  });
}

export function buildInducedDemandSweep(
  baseParams: TransitCongestionParams
): InducedDemandSweepPoint[] {
  const capacities = [20, 35, 50, 65, 80, 95];
  return capacities.map((cap) => {
    const lowElast = runTransitCongestionSimulation({
      ...baseParams,
      roadCapacityExpansionIdx: cap,
      inducedDemandElasticity: 0.15,
    });
    const highElast = runTransitCongestionSimulation({
      ...baseParams,
      roadCapacityExpansionIdx: cap,
      inducedDemandElasticity: 1.05,
    });
    return {
      roadCapacityExpansionIdx: cap,
      vcLowElasticity: lowElast.roadVcRatio,
      vcHighElasticity: highElast.roadVcRatio,
      commuteLowElasticityMin: lowElast.avgCommuteMinutes,
      commuteHighElasticityMin: highElast.avgCommuteMinutes,
    };
  });
}

export function loadSavedTransitScenarios(): SavedTransitScenario[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_TRANSIT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveTransitScenario(
  name: string,
  activeCase: TransitCaseStudy,
  params: TransitCongestionParams,
  result: TransitCongestionResult
): SavedTransitScenario[] {
  const existing = loadSavedTransitScenarios();
  const nextItem: SavedTransitScenario = {
    id: `transit_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name,
    caseId: activeCase.id,
    caseLabel: activeCase.shortLabel,
    params: { ...params },
    transitModeSharePct: result.transitModeSharePct,
    avgCommuteMinutes: result.avgCommuteMinutes,
    congestionLossPctGdp: result.congestionLossPctGdp,
    roadVcRatio: result.roadVcRatio,
    mobilityStatus: result.mobilityStatus,
    createdAt: new Date().toISOString(),
  };
  const updated = [nextItem, ...existing].slice(0, 6);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_TRANSIT_KEY, JSON.stringify(updated));
    } catch {
      // ignore storage quota errors
    }
  }
  return updated;
}

export function deleteTransitScenario(id: string): SavedTransitScenario[] {
  const next = loadSavedTransitScenarios().filter((s) => s.id !== id);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_TRANSIT_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }
  return next;
}

export function clearTransitScenarios(): SavedTransitScenario[] {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(STORAGE_TRANSIT_KEY);
    } catch {
      // ignore storage errors
    }
  }
  return [];
}
