export type FoodSecurityStatus =
  | "Terkendali & Aman"
  | "Waspada Koridor Harga"
  | "Rawan Defisit Stok"
  | "Krisis Inflasi Bergejolak";

export interface FoodInflationParams {
  /** El Nino / climate harvest shortfall intensity (0–35%) */
  elNinoHarvestShockPct: number;
  /** Initial government buffer stock / CBP in months of national demand (0.2–4.5) */
  initialBufferStockMonths: number;
  /** Price spike threshold above HPP that triggers SPHP market operation (2–25%) */
  sphpTriggerThresholdPct: number;
  /** HPP-to-HET price corridor width above HPP (6–32%) */
  priceCorridorWidthPct: number;
  /** Emergency import quota capacity & arrival agility (0–100%) */
  importQuotaCapacityPct: number;
  /** Targeted food aid / rice social assistance for Q1-Q2 (0–60%) */
  targetedFoodAidPct: number;
  /** Inter-regional logistics friction & hoarding markup (2–28%) */
  logisticsFrictionPct: number;
  /** Global grain/rice price & FX shock (-5% to +65%) */
  globalRicePriceShockPct: number;
  /** Household price elasticity of staple food demand (0.08–0.45) */
  foodDemandElasticity: number;
  /** Annual irrigation & post-harvest loss reduction (%/yr, 0–6%) */
  irrigationEfficiencyPctYr: number;
}

export interface FoodCaseStudy {
  id: string;
  episode: string;
  shortLabel: string;
  periodLabel: string;
  categoryTag: string;
  subtitleId: string;
  noteId: string;
  keyLessonId: string;
  defaultParams: FoodInflationParams;
}

export interface FoodMonthPoint {
  month: number;
  label: string;
  harvestIdx: number;
  bufferStockMonths: number;
  ricePriceIdx: number;
  hppFloorIdx: number;
  hetCeilingIdx: number;
  volatileFoodInflationPct: number;
  cpiContributionPct: number;
  sphpReleasePctDemand: number;
  importArrivalPctDemand: number;
}

export interface FoodQuintilePoint {
  quintile: string;
  label: string;
  foodSharePct: number;
  priceLossPctIncome: number;
  foodAidGainPctIncome: number;
  netWelfarePctIncome: number;
}

export interface FoodInflationResult {
  peakVolatileInflationPct: number;
  avgVolatileInflationPct: number;
  peakCpiContributionPct: number;
  peakRicePriceIdx: number;
  minBufferStockMonths: number;
  endingBufferStockMonths: number;
  stockoutMonths: number;
  monthsAboveHet: number;
  bottom40NetWelfarePct: number;
  fiscalCostPctApbn: number;
  stabilityScore: number;
  securityStatus: FoodSecurityStatus;
  timeline: FoodMonthPoint[];
  quintiles: FoodQuintilePoint[];
  narrativeId: string;
}

export interface ElNinoStockCell {
  elNinoHarvestShockPct: number;
  initialBufferStockMonths: number;
  peakVolatileInflationPct: number;
  stockoutMonths: number;
}

export interface ImportCorridorCell {
  importQuotaCapacityPct: number;
  priceCorridorWidthPct: number;
  peakVolatileInflationPct: number;
  fiscalCostPctApbn: number;
}

export interface BufferTradeoffPoint {
  initialBufferStockMonths: number;
  peakVolatileInflationPct: number;
  stockoutMonths: number;
  fiscalCostPctApbn: number;
  stabilityScore: number;
}

export interface FoodPreset {
  id: string;
  label: string;
  description: string;
  params: Partial<FoodInflationParams>;
}

export interface SavedFoodScenario {
  id: string;
  name: string;
  createdAt: string;
  caseId: string;
  episodeLabel: string;
  params: FoodInflationParams;
  peakVolatileInflationPct: number;
  stockoutMonths: number;
  bottom40NetWelfarePct: number;
  fiscalCostPctApbn: number;
  securityStatus: FoodSecurityStatus;
}

const STORAGE_KEY = "ei_food_inflation_scenarios_v1";
const MAX_SAVED_SCENARIOS = 6;
const TOTAL_MONTHS = 24;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

function round2(v: number): number {
  return Math.round(v * 100) / 100;
}

export const FOOD_CASE_STUDIES: FoodCaseStudy[] = [
  {
    id: "id_elnino_2023",
    episode: "Indonesia — El Niño & Lonjakan Harga Beras",
    shortLabel: "RI El Niño Beras",
    periodLabel: "2023–2024",
    categoryTag: "Kasus RI · Buffer Stock & SPHP",
    subtitleId:
      "Keterlambatan musim tanam akibat El Niño berbenturan dengan larangan ekspor global dan stok awal yang tipis.",
    noteId:
      "Pada 2023–2024, mundurnya panen raya menciptakan defisit pasokan musiman. Karena harga beras dunia melonjak dan kedatangan kuota impor membutuhkan jeda pelabuhan, harga eceran menembus HET sebelum operasi pasar SPHP dan bansos pangan menahan laju inflasi bergejolak.",
    keyLessonId:
      "Cadangan beras pemerintah minimal 1,8–2,5 bulan konsumsi dan impor yang dipicu lebih awal mencegah lonjakan harga eksponensial saat paceklik.",
    defaultParams: {
      elNinoHarvestShockPct: 18,
      initialBufferStockMonths: 1.1,
      sphpTriggerThresholdPct: 10,
      priceCorridorWidthPct: 16,
      importQuotaCapacityPct: 62,
      targetedFoodAidPct: 28,
      logisticsFrictionPct: 12,
      globalRicePriceShockPct: 32,
      foodDemandElasticity: 0.18,
      irrigationEfficiencyPctYr: 2.0,
    },
  },
  {
    id: "id_bansos_tpid",
    episode: "Indonesia — Koordinasi TPID, SPHP & Bansos Beras",
    shortLabel: "RI TPID & SPHP",
    periodLabel: "2024–2025",
    categoryTag: "Kasus RI · Stabilisasi IHK Daerah",
    subtitleId:
      "Penebalan stok CBP, kelancaran logistik antardaerah, dan bansos terarah menekan komponen inflasi bergejolak.",
    noteId:
      "Sinergi Tim Pengendalian Inflasi Daerah (TPID), Gerakan Pangan Murah, dan penyaluran bantuan pangan 10 kg untuk 22 juta keluarga penerima manfaat meredam dampak langsung ke kelompok Q1–Q2 sekaligus menjaga ekspektasi inflasi Bank Indonesia.",
    keyLessonId:
      "Kombinasi operasi pasar SPHP responsif dan bantuan pangan langsung jauh lebih ramah fiskal daripada mematok harga artifisial tanpa stok fisik.",
    defaultParams: {
      elNinoHarvestShockPct: 12,
      initialBufferStockMonths: 2.4,
      sphpTriggerThresholdPct: 6,
      priceCorridorWidthPct: 14,
      importQuotaCapacityPct: 75,
      targetedFoodAidPct: 42,
      logisticsFrictionPct: 8,
      globalRicePriceShockPct: 16,
      foodDemandElasticity: 0.20,
      irrigationEfficiencyPctYr: 3.4,
    },
  },
  {
    id: "in_export_ban",
    episode: "India — Cadangan FCI & Restriksi Ekspor",
    shortLabel: "India FCI",
    periodLabel: "2022–2024",
    categoryTag: "Benchmark Global · Proteksi Stok Domestik",
    subtitleId:
      "Stok cadangan sangat besar dikombinasikan pembatasan ekspor menekan harga domestik namun mengguncang pasar dunia.",
    noteId:
      "India menjaga stabilitas harga domestik lewat stok Food Corporation of India (FCI) dan distribusi PDS bersubsidi luas, tetapi penghentian ekspor beras non-basmati memicu lonjakan harga impor bagi negara pengimpor.",
    keyLessonId:
      "Stok fisik yang besar menstabilkan harga dalam negeri, namun penutupan ekspor menciptakan eksternalitas inflasi global dan biaya penyimpanan APBN tinggi.",
    defaultParams: {
      elNinoHarvestShockPct: 14,
      initialBufferStockMonths: 3.6,
      sphpTriggerThresholdPct: 7,
      priceCorridorWidthPct: 12,
      importQuotaCapacityPct: 15,
      targetedFoodAidPct: 48,
      logisticsFrictionPct: 11,
      globalRicePriceShockPct: 28,
      foodDemandElasticity: 0.16,
      irrigationEfficiencyPctYr: 2.8,
    },
  },
  {
    id: "ph_crisis_2008",
    episode: "Filipina & Krisis Pangan Dunia (2008)",
    shortLabel: "Krisis Beras 2008",
    periodLabel: "2007–2009",
    categoryTag: "Benchmark Global · Panic Buying & Impor",
    subtitleId:
      "Ketika negara produsen menahan ekspor dan stok awal rendah, pembelian panik menggandakan harga pangan internasional.",
    noteId:
      "Pada 2008, tender impor agresif di tengah menipisnya pasar beras global memicu efek spiral harga. Negara importir tanpa cadangan domestik memadai mengalami lonjakan inflasi pangan bergejolak di atas 15%.",
    keyLessonId:
      "Ketergantungan murni pada pasar spot internasional saat krisis berisiko terkena lonjakan harga ekstrem dan antrean kargo.",
    defaultParams: {
      elNinoHarvestShockPct: 20,
      initialBufferStockMonths: 0.6,
      sphpTriggerThresholdPct: 14,
      priceCorridorWidthPct: 18,
      importQuotaCapacityPct: 40,
      targetedFoodAidPct: 14,
      logisticsFrictionPct: 18,
      globalRicePriceShockPct: 58,
      foodDemandElasticity: 0.14,
      irrigationEfficiencyPctYr: 1.5,
    },
  },
  {
    id: "cn_strategic_grain",
    episode: "Tiongkok — Cadangan Strategis & Investasi Irigasi",
    shortLabel: "Tiongkok Stok",
    periodLabel: "2015–2025",
    categoryTag: "Benchmark Global · Ketahanan Struktural",
    subtitleId:
      "Kombinasi stok penyangga raksasa dan modernisasi irigasi menjaga volatilitas harga pokok tetap sempit.",
    noteId:
      "Tiongkok mempertahankan cadangan biji-bijian nasional di atas standar FAO sembari menaikkan produktivitas irigasi. Harga dalam negeri relatif terisolasi dari gejolak iklim sesaat meski biaya penyimpanan gudang negara cukup besar.",
    keyLessonId:
      "Investasi irigasi dan pengurangan susut panen menurunkan kebutuhan impor jangka panjang, meski harus menimbang biaya carrying stok.",
    defaultParams: {
      elNinoHarvestShockPct: 10,
      initialBufferStockMonths: 4.0,
      sphpTriggerThresholdPct: 5,
      priceCorridorWidthPct: 15,
      importQuotaCapacityPct: 55,
      targetedFoodAidPct: 30,
      logisticsFrictionPct: 6,
      globalRicePriceShockPct: 18,
      foodDemandElasticity: 0.22,
      irrigationEfficiencyPctYr: 5.0,
    },
  },
  {
    id: "global_wheat_shock",
    episode: "Global — Kejutan Gandum, Jagung & Pakan",
    shortLabel: "Kejutan Gandum",
    periodLabel: "2022–2024",
    categoryTag: "Benchmark Global · Rantai Pasok Terputus",
    subtitleId:
      "Gangguan koridor ekspor pangan memukul negara pengimpor terigu, pakan ternak, dan harga protein rumah tangga.",
    noteId:
      "Blokade pelabuhan dan lonjakan ongkos pengapalan menaikkan harga impor pangan dan pakan secara serentak, merambat ke harga mie, roti, telur, dan daging unggas di pasar domestik.",
    keyLessonId:
      "Diversifikasi sumber pasokan impor serta pengurangan friksi logistik pelabuhan-pasar penting saat harga dunia melonjak.",
    defaultParams: {
      elNinoHarvestShockPct: 15,
      initialBufferStockMonths: 0.9,
      sphpTriggerThresholdPct: 11,
      priceCorridorWidthPct: 22,
      importQuotaCapacityPct: 68,
      targetedFoodAidPct: 20,
      logisticsFrictionPct: 19,
      globalRicePriceShockPct: 48,
      foodDemandElasticity: 0.26,
      irrigationEfficiencyPctYr: 2.2,
    },
  },
];

export const DEFAULT_FOOD_PARAMS: FoodInflationParams = {
  ...FOOD_CASE_STUDIES[0].defaultParams,
};

export const FOOD_PRESETS: FoodPreset[] = [
  {
    id: "severe_elnino",
    label: "Kejutan El Niño Berat",
    description: "Panen turun 26%, stok awal tipis 0,8 bln, dan harga dunia naik +38%.",
    params: {
      elNinoHarvestShockPct: 26,
      initialBufferStockMonths: 0.8,
      globalRicePriceShockPct: 38,
      importQuotaCapacityPct: 45,
    },
  },
  {
    id: "hoarding_logistics",
    label: "Friksi Logistik & Penimbunan",
    description: "Hambatan distribusi 24% dan SPHP lambat merespons (ambang 20%).",
    params: {
      logisticsFrictionPct: 24,
      sphpTriggerThresholdPct: 20,
      targetedFoodAidPct: 10,
    },
  },
  {
    id: "fortified_bulog",
    label: "Stok Penyangga Kuat + Bansos",
    description: "Cadangan 3,2 bln, SPHP responsif 5%, impor 85%, dan bansos 48%.",
    params: {
      initialBufferStockMonths: 3.2,
      sphpTriggerThresholdPct: 5,
      importQuotaCapacityPct: 85,
      targetedFoodAidPct: 48,
      irrigationEfficiencyPctYr: 4.2,
    },
  },
  {
    id: "open_corridor",
    label: "Koridor Lebar & Impor Cepat",
    description: "Lebar koridor 28% dan impor 92% dengan stok penyangga minimal 0,9 bln.",
    params: {
      initialBufferStockMonths: 0.9,
      priceCorridorWidthPct: 28,
      importQuotaCapacityPct: 92,
      targetedFoodAidPct: 22,
    },
  },
];

export function runFoodInflationSimulation(
  params: FoodInflationParams
): FoodInflationResult {
  const elNino = clamp(params.elNinoHarvestShockPct / 100, 0, 0.42);
  const initStockMonths = clamp(params.initialBufferStockMonths, 0.15, 5.0);
  const sphpTrigger = clamp(params.sphpTriggerThresholdPct / 100, 0.01, 0.30);
  const corridorWidth = clamp(params.priceCorridorWidthPct / 100, 0.04, 0.38);
  const importCap = clamp(params.importQuotaCapacityPct / 100, 0, 1.0);
  const foodAid = clamp(params.targetedFoodAidPct / 100, 0, 0.70);
  const friction = clamp(params.logisticsFrictionPct / 100, 0.01, 0.35);
  const globalShock = clamp(params.globalRicePriceShockPct / 100, -0.10, 0.80);
  const elasticity = clamp(params.foodDemandElasticity, 0.06, 0.55);
  const irrGain = clamp(params.irrigationEfficiencyPctYr / 100, 0, 0.08);

  const hppFloorIdx = 100;
  const hetCeilingIdx = round1(hppFloorIdx * (1 + corridorWidth));
  const monthlyDemand = 100; // normalized baseline consumption = 100 units/mo

  // World import parity price index (102 base parity + global shock + port/distribution friction)
  const worldParityIdx = 102 * (1 + globalShock) * (1 + 0.35 * friction);

  let bufferUnits = initStockMonths * monthlyDemand;
  const maxWarehouseUnits = 5.5 * monthlyDemand;
  let pendingImportPipeline = 0;

  const timeline: FoodMonthPoint[] = [];
  let peakVolatileInflationPct = 0;
  let sumVolatileInflation = 0;
  let peakCpiContributionPct = 0;
  let peakRicePriceIdx = 100;
  let minBufferStockMonths = initStockMonths;
  let stockoutMonths = 0;
  let monthsAboveHet = 0;
  let cumulativeSphp = 0;
  let cumulativeImport = 0;
  let cumulativeStockMonths = 0;

  for (let m = 1; m <= TOTAL_MONTHS; m++) {
    // Bimodal seasonal net supply wave (smoothed by private mill inventories around ±7%)
    const seasonalWave =
      5.5 * Math.sin(((m - 1.5) * 2 * Math.PI) / 12) +
      2.5 * Math.sin(((m - 2.0) * 4 * Math.PI) / 12);

    // El Nino shock ramps smoothly over months 2..14 then recovers
    const shockShape =
      m <= 14
        ? Math.sin((Math.min(m, 14) / 14) * Math.PI)
        : Math.max(0, 0.35 * Math.exp(-0.35 * (m - 14)));
    const harvestLoss = elNino * 56 * (0.35 + 0.65 * shockShape);

    // Structural irrigation / post-harvest improvement accumulates over months
    const structuralGain = monthlyDemand * irrGain * (m / 12) * 0.75;

    const harvestIdx = clamp(
      monthlyDemand + seasonalWave - harvestLoss + structuralGain,
      58,
      135
    );

    // Imports ordered in previous months arrive with 1-month logistics lag
    const importArrival = pendingImportPipeline;
    cumulativeImport += importArrival;

    // Precautionary / speculative hoarding intensifies when buffer stocks fall below 0.95 months
    const stockMonthsBefore = bufferUnits / monthlyDemand;
    const scarcityRatio = clamp((0.95 - stockMonthsBefore) / 0.95, 0, 1);
    const hoardingWithheld =
      (scarcityRatio * 6.0 + (shockShape > 0.4 ? 1.8 : 0)) * (0.4 + 1.2 * friction);

    // Raw private market supply before government Bulog/SPHP intervention
    const rawSupply = harvestIdx + importArrival - hoardingWithheld;

    // Preliminary market-clearing pressure estimate
    const prelimGapRatio = (monthlyDemand - rawSupply) / monthlyDemand;
    const prelimPriceIdx =
      100 * (1 + prelimGapRatio / (elasticity * 3.0)) * (1 + 0.14 * friction);

    // Trigger SPHP market operation if prelim price breaches trigger or HET ceiling
    let sphpRelease = 0;
    const triggerPrice = hppFloorIdx * (1 + sphpTrigger);
    const effectiveTrigger = Math.min(triggerPrice, hetCeilingIdx);
    if (prelimPriceIdx > effectiveTrigger && bufferUnits > 0) {
      const desiredRelease =
        Math.max(0, monthlyDemand - rawSupply) * 0.88 +
        Math.max(0, prelimPriceIdx - effectiveTrigger) * 0.25;
      sphpRelease = Math.min(bufferUnits, desiredRelease, 52);
      bufferUnits = Math.max(0, bufferUnits - sphpRelease);
      cumulativeSphp += sphpRelease;
    }

    // Absorb surplus into Bulog buffer stock if harvest pushes price below HPP floor
    if (prelimPriceIdx < hppFloorIdx && bufferUnits < maxWarehouseUnits) {
      const absorb = Math.min(
        maxWarehouseUnits - bufferUnits,
        Math.max(0, rawSupply - monthlyDemand) * 0.78
      );
      bufferUnits += absorb;
    }

    const effectiveSupply = rawSupply + sphpRelease;
    const netDeficitRatio = (monthlyDemand - effectiveSupply) / monthlyDemand;

    // Critical operational iron-stock exhaustion (< 0.22 months reserve with unmet deficit)
    const stockMonthsAfter = bufferUnits / monthlyDemand;
    if (stockMonthsAfter < 0.22 && netDeficitRatio > 0.015) {
      stockoutMonths++;
    }

    // Williams-Wright non-linear price response + partial world parity spillover
    const domesticScarcityPush =
      netDeficitRatio > 0
        ? (netDeficitRatio / (elasticity * 3.1)) * 100 * (1 + 0.55 * scarcityRatio)
        : (netDeficitRatio / (elasticity * 4.5)) * 45;

    const worldSpillover =
      Math.max(0, worldParityIdx - 100) * (0.20 + 0.25 * (1 - clamp(stockMonthsAfter / 3.0, 0, 0.85)));

    const frictionMarkUp = friction * 16 * (0.5 + 0.8 * scarcityRatio);

    // SPHP stabilization & HET discipline dampens tail spikes while buffer remains non-zero
    const corridorAnchorPull =
      stockMonthsAfter > 0.22 && prelimPriceIdx > hetCeilingIdx
        ? -Math.min(12, (prelimPriceIdx - hetCeilingIdx) * 0.35)
        : 0;

    const rawPriceIdx =
      100 +
      domesticScarcityPush +
      worldSpillover +
      frictionMarkUp +
      corridorAnchorPull;

    const ricePriceIdx = round1(clamp(rawPriceIdx, 88, 215));
    if (ricePriceIdx > hetCeilingIdx) monthsAboveHet++;

    // Next month's emergency import order proportional to actual supply gap (never overshoots)
    const observedSupplyGap = Math.max(0, monthlyDemand - rawSupply);
    const stockShortfall = Math.max(0, 1.35 - stockMonthsAfter);
    const importOrderNeed = clamp(
      observedSupplyGap * 0.72 + stockShortfall * 3.8,
      0,
      24
    );
    pendingImportPipeline =
      ricePriceIdx > effectiveTrigger || stockMonthsAfter < 0.85
        ? importOrderNeed * importCap
        : 0;

    // Effective consumer inflation dampened modestly by targeted food aid (bansos beras)
    const headlineFoodChange = Math.max(0, ricePriceIdx - 100);
    const volatileFoodInflationPct = round2(
      headlineFoodChange * (1 - 0.14 * foodAid)
    );
    // Volatile food accounts for ~19% of Indonesia CPI basket
    const cpiContributionPct = round2(volatileFoodInflationPct * 0.19);

    peakVolatileInflationPct = Math.max(peakVolatileInflationPct, volatileFoodInflationPct);
    sumVolatileInflation += volatileFoodInflationPct;
    peakCpiContributionPct = Math.max(peakCpiContributionPct, cpiContributionPct);
    peakRicePriceIdx = Math.max(peakRicePriceIdx, ricePriceIdx);
    minBufferStockMonths = Math.min(minBufferStockMonths, stockMonthsAfter);
    cumulativeStockMonths += stockMonthsAfter;

    timeline.push({
      month: m,
      label: `B${m}`,
      harvestIdx: round1(harvestIdx),
      bufferStockMonths: round2(stockMonthsAfter),
      ricePriceIdx,
      hppFloorIdx,
      hetCeilingIdx,
      volatileFoodInflationPct,
      cpiContributionPct,
      sphpReleasePctDemand: round1(sphpRelease),
      importArrivalPctDemand: round1(importArrival),
    });
  }

  const avgVolatileInflationPct = round2(sumVolatileInflation / TOTAL_MONTHS);
  const endingBufferStockMonths =
    timeline[timeline.length - 1].bufferStockMonths;

  // Household Quintile Incidence (Q1 poorest spends ~58% on food -> Q5 richest ~22%)
  // Average food price overshoot across 24 months drives real income squeeze
  const avgPriceOvershootPct =
    timeline.reduce((acc, pt) => acc + Math.max(0, pt.ricePriceIdx - 100), 0) /
    TOTAL_MONTHS;

  const foodSharesPct = [58, 49, 41, 33, 22];
  // Staple rice/grain represents roughly ~26% of food budget across low-income households
  const stapleWeightFactor = [0.24, 0.21, 0.17, 0.13, 0.08];
  // Targeted food aid (Bansos Beras / PKH Sembako) concentrates heavily on Q1 & Q2
  const bansosCoverageWeights = [0.48, 0.34, 0.13, 0.04, 0.01];

  const quintiles: FoodQuintilePoint[] = [
    "Q1 (20% Termiskin)",
    "Q2 (Menengah Bawah)",
    "Q3 (Menengah)",
    "Q4 (Menengah Atas)",
    "Q5 (20% Terkaya)",
  ].map((label, idx) => {
    const priceLossPctIncome = round2(
      avgPriceOvershootPct * stapleWeightFactor[idx]
    );
    const aidScale = 2.6 * foodAid * (0.45 + 0.03 * avgPriceOvershootPct);
    const foodAidGainPctIncome = round2(
      aidScale * bansosCoverageWeights[idx] * (5.2 / (idx + 1.2))
    );
    const netWelfarePctIncome = round2(
      foodAidGainPctIncome - priceLossPctIncome
    );

    return {
      quintile: `Q${idx + 1}`,
      label,
      foodSharePct: foodSharesPct[idx],
      priceLossPctIncome,
      foodAidGainPctIncome,
      netWelfarePctIncome,
    };
  });

  const bottom40NetWelfarePct = round2(
    (quintiles[0].netWelfarePctIncome + quintiles[1].netWelfarePctIncome) / 2
  );

  // Fiscal Cost (% APBN): warehouse carrying cost + import price gap + bansos + irrigation investment
  const avgStockMonths = cumulativeStockMonths / TOTAL_MONTHS;
  const carryingCost = avgStockMonths * 0.26;
  const importCost =
    (cumulativeImport / TOTAL_MONTHS) *
    Math.max(0.05, (worldParityIdx - 96) / 100) *
    0.045;
  const sphpCost = (cumulativeSphp / TOTAL_MONTHS) * 0.018;
  const aidFiscalCost = foodAid * 0.95;
  const irrigationFiscalCost = irrGain * 8.5;
  const fiscalCostPctApbn = round2(
    clamp(carryingCost + importCost + sphpCost + aidFiscalCost + irrigationFiscalCost, 0.15, 6.5)
  );

  // Composite Food Security & Price Stability Score (0-100)
  const inflationPenalty = peakVolatileInflationPct * 1.35;
  const stockoutPenalty = stockoutMonths * 2.8 + monthsAboveHet * 0.8;
  const welfareAdjustment = clamp(bottom40NetWelfarePct * 2.5, -15, 14);
  const fiscalPenalty = Math.max(0, fiscalCostPctApbn - 2.2) * 3.5;
  const stabilityScore = round1(
    clamp(94 - inflationPenalty - stockoutPenalty + welfareAdjustment - fiscalPenalty, 8, 98)
  );

  let securityStatus: FoodSecurityStatus;
  if (peakVolatileInflationPct >= 22 || stockoutMonths >= 5) {
    securityStatus = "Krisis Inflasi Bergejolak";
  } else if (stockoutMonths >= 2 || minBufferStockMonths < 0.35) {
    securityStatus = "Rawan Defisit Stok";
  } else if (peakVolatileInflationPct >= 11.5 || monthsAboveHet >= 6) {
    securityStatus = "Waspada Koridor Harga";
  } else {
    securityStatus = "Terkendali & Aman";
  }

  const stockMsg =
    stockoutMonths > 0
      ? `Cadangan CBP sempat menyentuh batas kritis selama ${stockoutMonths} bulan (minimum ${minBufferStockMonths.toFixed(2)} bln), memicu lonjakan harga hingga indeks ${peakRicePriceIdx.toFixed(1)}.`
      : `Cadangan CBP bertahan aman di atas ${minBufferStockMonths.toFixed(2)} bulan konsumsi sepanjang 24 bulan tanpa kekosongan stok.`;

  const welfareMsg =
    bottom40NetWelfarePct >= -0.4
      ? `Bantuan pangan terarah (${params.targetedFoodAidPct}%) melindungi daya beli 40% terbawah pada ${bottom40NetWelfarePct >= 0 ? "+" : ""}${bottom40NetWelfarePct.toFixed(2)}% pendapatan dengan biaya anggaran ${fiscalCostPctApbn.toFixed(2)}% APBN.`
      : `Lonjakan inflasi bergejolak puncak (+${peakVolatileInflationPct.toFixed(1)}%, andil IHK +${peakCpiContributionPct.toFixed(2)}%) menekan kesejahteraan bersih Q1–Q2 sebesar ${bottom40NetWelfarePct.toFixed(2)}%.`;

  const narrativeId = `${stockMsg} ${welfareMsg}`;

  return {
    peakVolatileInflationPct: round2(peakVolatileInflationPct),
    avgVolatileInflationPct,
    peakCpiContributionPct: round2(peakCpiContributionPct),
    peakRicePriceIdx,
    minBufferStockMonths: round2(minBufferStockMonths),
    endingBufferStockMonths,
    stockoutMonths,
    monthsAboveHet,
    bottom40NetWelfarePct,
    fiscalCostPctApbn,
    stabilityScore,
    securityStatus,
    timeline,
    quintiles,
    narrativeId,
  };
}

/** 2D Sweep 1: El Nino Harvest Shock (%) × Initial Buffer Stock (months) */
export function buildElNinoStockSweep(
  params: FoodInflationParams
): ElNinoStockCell[] {
  const shocks = [0, 7, 14, 21, 28, 35];
  const stocks = [0.4, 1.0, 1.6, 2.2, 3.0, 4.0];
  const cells: ElNinoStockCell[] = [];

  for (const elNinoHarvestShockPct of shocks) {
    for (const initialBufferStockMonths of stocks) {
      const res = runFoodInflationSimulation({
        ...params,
        elNinoHarvestShockPct,
        initialBufferStockMonths,
      });
      cells.push({
        elNinoHarvestShockPct,
        initialBufferStockMonths,
        peakVolatileInflationPct: res.peakVolatileInflationPct,
        stockoutMonths: res.stockoutMonths,
      });
    }
  }
  return cells;
}

/** 2D Sweep 2: Import Quota Agility (%) × HPP-HET Corridor Width (%) */
export function buildImportCorridorSweep(
  params: FoodInflationParams
): ImportCorridorCell[] {
  const imports = [0, 20, 40, 60, 80, 100];
  const corridors = [6, 11, 16, 21, 26, 32];
  const cells: ImportCorridorCell[] = [];

  for (const importQuotaCapacityPct of imports) {
    for (const priceCorridorWidthPct of corridors) {
      const res = runFoodInflationSimulation({
        ...params,
        importQuotaCapacityPct,
        priceCorridorWidthPct,
      });
      cells.push({
        importQuotaCapacityPct,
        priceCorridorWidthPct,
        peakVolatileInflationPct: res.peakVolatileInflationPct,
        fiscalCostPctApbn: res.fiscalCostPctApbn,
      });
    }
  }
  return cells;
}

/** 1D Sweep 3: Buffer Stock Target Trade-Off Curve (0.25–4.0 months) */
export function buildBufferTradeoffSweep(
  params: FoodInflationParams
): BufferTradeoffPoint[] {
  const targets = [0.25, 0.6, 1.0, 1.5, 2.0, 2.6, 3.2, 4.0];
  return targets.map((initialBufferStockMonths) => {
    const res = runFoodInflationSimulation({
      ...params,
      initialBufferStockMonths,
    });
    return {
      initialBufferStockMonths,
      peakVolatileInflationPct: res.peakVolatileInflationPct,
      stockoutMonths: res.stockoutMonths,
      fiscalCostPctApbn: res.fiscalCostPctApbn,
      stabilityScore: res.stabilityScore,
    };
  });
}

// LocalStorage Persistence Helpers (max 6 scenarios)
function isValidScenario(item: unknown): item is SavedFoodScenario {
  if (!item || typeof item !== "object") return false;
  const x = item as Record<string, unknown>;
  return (
    typeof x.id === "string" &&
    typeof x.name === "string" &&
    typeof x.caseId === "string" &&
    x.params !== null &&
    typeof x.params === "object" &&
    typeof x.peakVolatileInflationPct === "number" &&
    typeof x.stockoutMonths === "number"
  );
}

export function loadSavedFoodScenarios(): SavedFoodScenario[] {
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

export function saveFoodScenario(
  name: string,
  cs: FoodCaseStudy,
  params: FoodInflationParams,
  result: FoodInflationResult
): SavedFoodScenario[] {
  const existing = loadSavedFoodScenarios();
  const entry: SavedFoodScenario = {
    id: `fd_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: name.trim(),
    createdAt: new Date().toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }),
    caseId: cs.id,
    episodeLabel: cs.shortLabel,
    params: { ...params },
    peakVolatileInflationPct: result.peakVolatileInflationPct,
    stockoutMonths: result.stockoutMonths,
    bottom40NetWelfarePct: result.bottom40NetWelfarePct,
    fiscalCostPctApbn: result.fiscalCostPctApbn,
    securityStatus: result.securityStatus,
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

export function deleteFoodScenario(id: string): SavedFoodScenario[] {
  const next = loadSavedFoodScenarios().filter((s) => s.id !== id);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }
  return next;
}

export function clearFoodScenarios(): SavedFoodScenario[] {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  }
  return [];
}
