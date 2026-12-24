export interface WaterSanitationParams {
  lifelineTariffKIdrM3: number; // 1 - 12 rb Rp/m³ tarif blok dasar rumah tangga miskin (MBR)
  upperBlockTariffKIdrM3: number; // 4 - 30 rb Rp/m³ tarif blok atas, niaga & industri
  nrwLeakagePct: number; // 5 - 60 % kebocoran fisik & komersial (Non-Revenue Water)
  groundwaterRegulationIdx: number; // 10 - 95 poin pajak, meteran & penegakan pembatasan air tanah
  recycledDesalSharePct: number; // 0 - 65 % porsi pasokan air daur ulang (NEWater) & desalinasi
  pipeSanitationCapexT: number; // 0.5 - 15 Rp T/thn belanja modal jaringan pipa & IPAL sanitasi
  poorConnectionSubsidyPct: number; // 0 - 100 % subsidi sambungan rumah bagi masyarakat miskin
  climateDroughtStressIdx: number; // 15 - 95 poin tekanan kekeringan & variabilitas curah hujan
  urbanDemandGrowthIdx: number; // 25 - 95 poin tekanan pertumbuhan penduduk & industri kota
  utilityBillingEfficiencyPct: number; // 45 - 98 % efisiensi penagihan & tata kelola PDAM
}

export type WaterSystemStatus =
  | "Ketahanan Air Tinggi & Sanitasi Universal"
  | "Reformasi NRW & Transisi Tarif"
  | "Tarif Murah Merata & Defisit PDAM"
  | "Krisis Air Tanah & Risiko Day Zero";

export type WaterUserSegmentId =
  | "poor_mbr"
  | "middle_household"
  | "commercial_hotel"
  | "heavy_industry";

export interface WaterSegmentBreakdown {
  segmentId: WaterUserSegmentId;
  label: string;
  description: string;
  effectiveTariffKIdrM3: number;
  dailyUseLitersPerUnit: number;
  revenueSharePct: number;
  crossSubsidyNote: string;
}

export interface WaterTimelinePoint {
  year: number;
  label: string;
  waterSecurityPct: number;
  unreformedSecurityPct: number;
  safeWaterSanitationPct: number;
  unreformedSanitationPct: number;
  costRecoveryRatioPct: number;
}

export interface WaterSanitationResult {
  waterSecurityPct: number;
  effectiveNrwPct: number;
  safeWaterSanitationPct: number;
  costRecoveryRatioPct: number;
  groundwaterDepletionIdx: number;
  poorHouseholdBurdenPct: number;
  crossSubsidyPoolTrillionIdr: number;
  healthBenefitTrillionIdr: number;
  avgConsumptionLitersPerCapita: number;
  waterSystemStatus: WaterSystemStatus;
  segments: WaterSegmentBreakdown[];
  timeline: WaterTimelinePoint[];
  policySummary: string;
}

export interface WaterCaseStudy {
  id: string;
  shortLabel: string;
  episode: string;
  categoryTag: string;
  period: string;
  contextSummary: string;
  structuralLesson: string;
  defaultParams: WaterSanitationParams;
}

export interface WaterPreset {
  id: string;
  label: string;
  description: string;
  params: WaterSanitationParams;
}

export interface SavedWaterScenario {
  id: string;
  name: string;
  caseId: string;
  caseLabel: string;
  params: WaterSanitationParams;
  waterSecurityPct: number;
  effectiveNrwPct: number;
  safeWaterSanitationPct: number;
  costRecoveryRatioPct: number;
  waterSystemStatus: WaterSystemStatus;
  createdAt: string;
}

export interface NrwCostRecoverySweepPoint {
  nrwLeakagePct: number;
  costRecoveryRatioPct: number;
  waterSecurityPct: number;
  effectiveNrwPct: number;
}

export interface BlockTariffSweepPoint {
  upperBlockTariffKIdrM3: number;
  avgConsumptionLitersPerCapita: number;
  crossSubsidyPoolTrillionIdr: number;
  costRecoveryRatioPct: number;
  poorHouseholdBurdenPct: number;
}

export interface GroundwaterRegulationSweepPoint {
  groundwaterRegulationIdx: number;
  depletionHighDroughtIdx: number;
  depletionLowDroughtIdx: number;
  securityHighDroughtPct: number;
}

const STORAGE_WATER_KEY = "ei_water_sanitation_scenarios_v1";

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export const DEFAULT_WATER_PARAMS: WaterSanitationParams = {
  lifelineTariffKIdrM3: 3.5,
  upperBlockTariffKIdrM3: 13.0,
  nrwLeakagePct: 42,
  groundwaterRegulationIdx: 32,
  recycledDesalSharePct: 8,
  pipeSanitationCapexT: 3.5,
  poorConnectionSubsidyPct: 40,
  climateDroughtStressIdx: 58,
  urbanDemandGrowthIdx: 78,
  utilityBillingEfficiencyPct: 72,
};

export const WATER_PRESETS: WaterPreset[] = [
  {
    id: "newater_universal",
    label: "NEWater & Sanitasi Universal",
    description:
      "NRW sangat rendah (8%), daur ulang air 55%, tarif blok atas progresif Rp 24 rb/m³, dan regulasi air tanah ketat mengamankan ketahanan air jangka panjang.",
    params: {
      lifelineTariffKIdrM3: 4.5,
      upperBlockTariffKIdrM3: 24.0,
      nrwLeakagePct: 8,
      groundwaterRegulationIdx: 90,
      recycledDesalSharePct: 55,
      pipeSanitationCapexT: 12.0,
      poorConnectionSubsidyPct: 90,
      climateDroughtStressIdx: 48,
      urbanDemandGrowthIdx: 68,
      utilityBillingEfficiencyPct: 96,
    },
  },
  {
    id: "day_zero_groundwater_crisis",
    label: "Krisis Air Tanah & Risiko Day Zero",
    description:
      "Kekeringan ekstrem (88 pt), regulasi air tanah sangat lemah (14 pt), NRW 48%, dan tanpa daur ulang memicu penipisan akuifer serta ancaman amblesan tanah.",
    params: {
      lifelineTariffKIdrM3: 3.0,
      upperBlockTariffKIdrM3: 9.0,
      nrwLeakagePct: 48,
      groundwaterRegulationIdx: 14,
      recycledDesalSharePct: 2,
      pipeSanitationCapexT: 1.5,
      poorConnectionSubsidyPct: 20,
      climateDroughtStressIdx: 88,
      urbanDemandGrowthIdx: 90,
      utilityBillingEfficiencyPct: 58,
    },
  },
  {
    id: "flat_cheap_tariff_deficit",
    label: "Tarif Murah Merata & Defisit PDAM",
    description:
      "Tarif blok atas sangat murah (Rp 5,5 rb/m³), NRW tinggi (46%), dan penagihan lemah membuat utilitas defisit serta gagal memperluas pipa ke warga miskin.",
    params: {
      lifelineTariffKIdrM3: 2.0,
      upperBlockTariffKIdrM3: 5.5,
      nrwLeakagePct: 46,
      groundwaterRegulationIdx: 48,
      recycledDesalSharePct: 5,
      pipeSanitationCapexT: 2.0,
      poorConnectionSubsidyPct: 25,
      climateDroughtStressIdx: 46,
      urbanDemandGrowthIdx: 66,
      utilityBillingEfficiencyPct: 56,
    },
  },
  {
    id: "nrw_tariff_reform",
    label: "Reformasi NRW & Transisi Tarif",
    description:
      "Penurunan kebocoran pipa ke 18%, tarif blok atas Rp 17 rb/m³, dan subsidi sambungan warga miskin 70% menyehatkan PDAM sekaligus memperluas sanitasi.",
    params: {
      lifelineTariffKIdrM3: 3.5,
      upperBlockTariffKIdrM3: 17.0,
      nrwLeakagePct: 18,
      groundwaterRegulationIdx: 68,
      recycledDesalSharePct: 22,
      pipeSanitationCapexT: 7.5,
      poorConnectionSubsidyPct: 70,
      climateDroughtStressIdx: 50,
      urbanDemandGrowthIdx: 70,
      utilityBillingEfficiencyPct: 86,
    },
  },
];

export const WATER_CASE_STUDIES: WaterCaseStudy[] = [
  {
    id: "idn_jkt_groundwater",
    shortLabel: "RI Jakarta Air Tanah",
    episode: "Jakarta — Penurunan Muka Tanah, NRW Tinggi & Cakupan Pipa",
    categoryTag: "Studi Kasus Indonesia",
    period: "2019–2025",
    contextSummary:
      "Keterbatasan cakupan perpipaan di masa lalu dan kebocoran jaringan di atas 40% mendorong gedung komersial serta rumah tangga Jakarta menyedot air tanah dalam sehingga mempercepat risiko amblesan tanah pesisir.",
    structuralLesson:
      "Perluasan jaringan pipa air permukaan harus berjalan serempak dengan penutupan sumur dalam komersial dan penurunan NRW agar tidak terjebak tragedi milik bersama.",
    defaultParams: { ...DEFAULT_WATER_PARAMS },
  },
  {
    id: "idn_sby_pdam_reform",
    shortLabel: "RI Surabaya PDAM",
    episode: "Surabaya — PDAM Surya Sembada & Efisiensi Jaringan Kota",
    categoryTag: "Studi Kasus Indonesia",
    period: "2018–2025",
    contextSummary:
      "Surabaya menunjukkan bagaimana tata kelola PDAM profesional, perbaikan meteran pelanggan, dan tarif blok progresif mampu mendorong cakupan layanan tinggi sekaligus menekan kebocoran air dibanding rata-rata nasional.",
    structuralLesson:
      "Efisiensi penagihan dan pemeliharaan jaringan menghasilkan margin investasi baru yang bisa disalurkan untuk subsidi sambungan masyarakat berpenghasilan rendah.",
    defaultParams: {
      lifelineTariffKIdrM3: 3.0,
      upperBlockTariffKIdrM3: 15.5,
      nrwLeakagePct: 24,
      groundwaterRegulationIdx: 64,
      recycledDesalSharePct: 14,
      pipeSanitationCapexT: 6.0,
      poorConnectionSubsidyPct: 68,
      climateDroughtStressIdx: 50,
      urbanDemandGrowthIdx: 68,
      utilityBillingEfficiencyPct: 88,
    },
  },
  {
    id: "idn_sanitation_gap",
    shortLabel: "RI Sanitasi & Perdesaan",
    episode: "Indonesia — Kesenjangan Akses Sanitasi Aman & Air Jerigen",
    categoryTag: "Studi Kasus Indonesia",
    period: "2019–2025",
    contextSummary:
      "Di luar kota besar, banyak wilayah menghadapi kesenjangan instalasi pengolahan air limbah (IPAL) dan sambungan pipa, memaksa keluarga berpenghasilan rendah membeli air isi ulang atau jerigen yang per liternya jauh lebih mahal.",
    structuralLesson:
      "Subsidi sambungan awal bagi MBR jauh lebih efisien dan berkeadilan dibanding mematok tarif murah merata yang hanya dinikmati rumah tangga menengah-atas yang sudah tersambung pipa.",
    defaultParams: {
      lifelineTariffKIdrM3: 2.5,
      upperBlockTariffKIdrM3: 8.0,
      nrwLeakagePct: 38,
      groundwaterRegulationIdx: 30,
      recycledDesalSharePct: 4,
      pipeSanitationCapexT: 2.5,
      poorConnectionSubsidyPct: 32,
      climateDroughtStressIdx: 54,
      urbanDemandGrowthIdx: 64,
      utilityBillingEfficiencyPct: 65,
    },
  },
  {
    id: "sgp_newater_desal",
    shortLabel: "Singapura NEWater",
    episode: "Singapura — Four National Taps, NEWater & Penentuan Harga Penuh",
    categoryTag: "Benchmark Global",
    period: "2003–2025",
    contextSummary:
      "Singapura memadukan daur ulang air berteknologi tinggi (NEWater), desalinasi, kebocoran NRW di bawah 6%, serta tarif penuh biaya produksi disertai bantuan langsung tunai bagi keluarga rentan.",
    structuralLesson:
      "Memisahkan fungsi efisiensi harga (mencegah pemborosan) dari fungsi perlindungan sosial (subsidi tepat sasaran) menciptakan ketahanan air tertinggi di dunia.",
    defaultParams: {
      lifelineTariffKIdrM3: 5.0,
      upperBlockTariffKIdrM3: 26.0,
      nrwLeakagePct: 6,
      groundwaterRegulationIdx: 94,
      recycledDesalSharePct: 60,
      pipeSanitationCapexT: 13.5,
      poorConnectionSubsidyPct: 92,
      climateDroughtStressIdx: 52,
      urbanDemandGrowthIdx: 70,
      utilityBillingEfficiencyPct: 97,
    },
  },
  {
    id: "zaf_cape_town_dayzero",
    shortLabel: "Cape Town Day Zero",
    episode: "Cape Town — Krisis Day Zero & Tarif Progresif Darurat",
    categoryTag: "Benchmark Global",
    period: "2017–2024",
    contextSummary:
      "Tiga tahun kekeringan ekstrem memangkas waduk Cape Town ke ambang kehabisan air (Day Zero), memaksa pemerintah memberlakukan tarif blok curam, kuota harian per kapita, dan kampanye konservasi masif.",
    structuralLesson:
      "Struktur tarif progresif tajam dan transparansi batas konsumsi efektif memangkas permintaan puncak lebih dari 40% saat guncangan iklim melanda.",
    defaultParams: {
      lifelineTariffKIdrM3: 3.5,
      upperBlockTariffKIdrM3: 25.0,
      nrwLeakagePct: 19,
      groundwaterRegulationIdx: 76,
      recycledDesalSharePct: 24,
      pipeSanitationCapexT: 5.5,
      poorConnectionSubsidyPct: 72,
      climateDroughtStressIdx: 86,
      urbanDemandGrowthIdx: 66,
      utilityBillingEfficiencyPct: 84,
    },
  },
  {
    id: "khm_phnom_penh_nrw",
    shortLabel: "Phnom Penh PPWSA",
    episode: "Phnom Penh — Reformasi PPWSA Menekan NRW dari 72% ke 8%",
    categoryTag: "Benchmark Global",
    period: "1993–2024",
    contextSummary:
      "Otoritas air Phnom Penh (PPWSA) berhasil membalik perusahaan utilitas merugi menjadi sehat secara finansial dengan memberantas sambungan ilegal, mengganti meteran, dan menyambungkan permukiman miskin.",
    structuralLesson:
      "Penurunan kebocoran pipa dan tata kelola penagihan yang tegas adalah investasi pasokan air paling murah dibanding membangun waduk baru.",
    defaultParams: {
      lifelineTariffKIdrM3: 2.8,
      upperBlockTariffKIdrM3: 14.5,
      nrwLeakagePct: 9,
      groundwaterRegulationIdx: 62,
      recycledDesalSharePct: 12,
      pipeSanitationCapexT: 6.8,
      poorConnectionSubsidyPct: 84,
      climateDroughtStressIdx: 44,
      urbanDemandGrowthIdx: 62,
      utilityBillingEfficiencyPct: 94,
    },
  },
];

export function runWaterSanitationSimulation(
  rawParams: WaterSanitationParams
): WaterSanitationResult {
  const p: WaterSanitationParams = {
    lifelineTariffKIdrM3: clamp(rawParams.lifelineTariffKIdrM3, 1, 12),
    upperBlockTariffKIdrM3: clamp(rawParams.upperBlockTariffKIdrM3, 4, 30),
    nrwLeakagePct: clamp(rawParams.nrwLeakagePct, 5, 60),
    groundwaterRegulationIdx: clamp(rawParams.groundwaterRegulationIdx, 10, 95),
    recycledDesalSharePct: clamp(rawParams.recycledDesalSharePct, 0, 65),
    pipeSanitationCapexT: clamp(rawParams.pipeSanitationCapexT, 0.5, 15),
    poorConnectionSubsidyPct: clamp(rawParams.poorConnectionSubsidyPct, 0, 100),
    climateDroughtStressIdx: clamp(rawParams.climateDroughtStressIdx, 15, 95),
    urbanDemandGrowthIdx: clamp(rawParams.urbanDemandGrowthIdx, 25, 95),
    utilityBillingEfficiencyPct: clamp(
      rawParams.utilityBillingEfficiencyPct,
      45,
      98
    ),
  };

  // 1. Effective Non-Revenue Water (physical leaks + commercial billing losses)
  const commercialLossAdd = ((100 - p.utilityBillingEfficiencyPct) / 55) * 8.5;
  const effectiveNrwPct = round1(
    clamp(p.nrwLeakagePct + commercialLossAdd, 4.5, 68.0)
  );

  // 2. Price-Responsive Water Demand (Liters/capita/day equivalent)
  const upperEffectiveTariff = Math.max(
    p.lifelineTariffKIdrM3 + 0.5,
    p.upperBlockTariffKIdrM3
  );
  const avgConsumptionLitersPerCapita = round1(
    clamp(
      215 -
        (upperEffectiveTariff - 4) * 3.8 +
        (p.urbanDemandGrowthIdx - 50) * 0.45 -
        (p.groundwaterRegulationIdx - 50) * 0.18,
      78,
      245
    )
  );

  // 3. Utility Cost Recovery Ratio (%)
  // Weighted average billed tariff per cubic meter across 4 user groups
  const weightedTariffKIdrM3 =
    p.lifelineTariffKIdrM3 * 0.18 +
    (p.lifelineTariffKIdrM3 * 0.3 + upperEffectiveTariff * 0.7) * 0.34 +
    upperEffectiveTariff * 1.18 * 0.26 +
    upperEffectiveTariff * 1.32 * 0.22;

  const unitSupplyCostKIdrM3 =
    6.4 +
    (p.recycledDesalSharePct / 100) * 3.4 +
    (p.climateDroughtStressIdx / 100) * 1.6;
  const billedShare = (1 - effectiveNrwPct / 100) * (p.utilityBillingEfficiencyPct / 100);
  const effectiveUnitRevenue = weightedTariffKIdrM3 * billedShare * 1.18;

  const costRecoveryRatioPct = round1(
    clamp((effectiveUnitRevenue / unitSupplyCostKIdrM3) * 100, 28, 175)
  );

  // 4. Cross-Subsidy Pool Generated by Upper-Block Progressive Tariff (Rp T / yr)
  const crossSubsidySpread = Math.max(
    0,
    upperEffectiveTariff - p.lifelineTariffKIdrM3
  );
  const crossSubsidyPoolTrillionIdr = round2(
    clamp(
      crossSubsidySpread *
        0.16 *
        billedShare *
        (0.75 + p.urbanDemandGrowthIdx / 140),
      0,
      9.5
    )
  );

  // 5. Piped Water & Safe Sanitation Coverage (%)
  const fiscalExpansionBoost =
    Math.min(costRecoveryRatioPct, 130) * 0.18 +
    p.pipeSanitationCapexT * 2.5 +
    p.poorConnectionSubsidyPct * 0.18;
  const safeWaterSanitationPct = round1(
    clamp(26 + fiscalExpansionBoost - (p.urbanDemandGrowthIdx - 50) * 0.12, 22, 99.5)
  );

  // 6. Tragedy of the Commons — Groundwater Depletion & Subsidence Risk Index (0-100, higher = worse)
  const unpipedSharePressure = Math.max(0, 100 - safeWaterSanitationPct) * 0.38;
  const groundwaterDepletionIdx = round1(
    clamp(
      34 +
        p.urbanDemandGrowthIdx * 0.34 +
        p.climateDroughtStressIdx * 0.28 +
        unpipedSharePressure -
        p.groundwaterRegulationIdx * 0.62 -
        p.recycledDesalSharePct * 0.32,
      8,
      98
    )
  );

  // 7. Water Security & Reserve Margin (% — higher = farther from Day Zero)
  const supplyResilience =
    54 +
    p.recycledDesalSharePct * 0.56 +
    (60 - effectiveNrwPct) * 0.42 +
    (upperEffectiveTariff - 8) * 0.45;
  const demandShockDrag =
    p.climateDroughtStressIdx * 0.36 +
    p.urbanDemandGrowthIdx * 0.18 +
    groundwaterDepletionIdx * 0.22;
  const waterSecurityPct = round1(
    clamp(supplyResilience - demandShockDrag, 12, 98)
  );

  // 8. Poor Household (MBR) Water Burden (% of monthly income)
  // Unpiped MBR must buy expensive jerrycan water (~28 rb/m³ equivalent)
  const unpipedRatio = clamp((100 - safeWaterSanitationPct) / 100, 0, 0.75);
  const blendedPoorTariff =
    (1 - unpipedRatio) * p.lifelineTariffKIdrM3 +
    unpipedRatio * (26 - (p.poorConnectionSubsidyPct / 100) * 8);
  const poorHouseholdBurdenPct = round1(
    clamp((blendedPoorTariff * 10) / 28, 0.8, 12.5)
  );

  // 9. Avoided Disease & Productivity Health Benefit (Rp T / yr)
  const healthBenefitTrillionIdr = round2(
    clamp(
      (safeWaterSanitationPct / 100) *
        (4.5 + p.urbanDemandGrowthIdx * 0.08) *
        (0.75 + p.poorConnectionSubsidyPct / 400),
      1.2,
      18.5
    )
  );

  // 10. 4 User Groups Breakdown
  const rawSegments: Array<{
    segmentId: WaterUserSegmentId;
    label: string;
    description: string;
    effectiveTariffKIdrM3: number;
    dailyUseLitersPerUnit: number;
    volWeight: number;
    crossSubsidyNote: string;
  }> = [
    {
      segmentId: "poor_mbr",
      label: "Rumah Tangga Miskin (MBR)",
      description:
        "Dilindungi tarif blok dasar (lifeline); bila belum tersambung pipa, terpaksa membayar air jerigen mahal.",
      effectiveTariffKIdrM3: round1(p.lifelineTariffKIdrM3),
      dailyUseLitersPerUnit: Math.round(
        clamp(112 - p.lifelineTariffKIdrM3 * 2.2, 65, 130)
      ),
      volWeight: 0.24,
      crossSubsidyNote:
        "Penerima subsidi silang & subsidi sambungan pipa rumah tangga.",
    },
    {
      segmentId: "middle_household",
      label: "Rumah Tangga Menengah",
      description:
        "Menikmati blok dasar untuk kebutuhan pokok dan terkena tarif progresif pada pemakaian berlebih.",
      effectiveTariffKIdrM3: round1(
        p.lifelineTariffKIdrM3 * 0.3 + upperEffectiveTariff * 0.7
      ),
      dailyUseLitersPerUnit: Math.round(avgConsumptionLitersPerCapita),
      volWeight: 0.34,
      crossSubsidyNote:
        "Responsif terhadap tarif blok atas untuk mencegah pemborosan air.",
    },
    {
      segmentId: "commercial_hotel",
      label: "Niaga, Mal & Perhotelan",
      description:
        "Pengguna puncak berdaya bayar tinggi dan penyumbang utama risiko ekstraksi air tanah bila tanpa pajak.",
      effectiveTariffKIdrM3: round1(upperEffectiveTariff * 1.18),
      dailyUseLitersPerUnit: Math.round(
        clamp(860 - upperEffectiveTariff * 14, 340, 920)
      ),
      volWeight: 0.22,
      crossSubsidyNote:
        "Sumber utama dana subsidi silang bagi MBR dan investasi jaringan pipa.",
    },
    {
      segmentId: "heavy_industry",
      label: "Industri Berat & Manufaktur",
      description:
        "Membutuhkan keandalan debit tinggi; sangat potensial beralih ke air daur ulang industri (NEWater).",
      effectiveTariffKIdrM3: round1(upperEffectiveTariff * 1.32),
      dailyUseLitersPerUnit: Math.round(
        clamp(1850 - upperEffectiveTariff * 28, 720, 1950)
      ),
      volWeight: 0.2,
      crossSubsidyNote:
        "Wajib metering ketat air tanah dan insentif daur ulang air limbah industri.",
    },
  ];

  const totalWeightedRev = rawSegments.reduce(
    (acc, s) => acc + s.effectiveTariffKIdrM3 * s.volWeight,
    0
  );
  const segments: WaterSegmentBreakdown[] = rawSegments.map((s) => ({
    segmentId: s.segmentId,
    label: s.label,
    description: s.description,
    effectiveTariffKIdrM3: s.effectiveTariffKIdrM3,
    dailyUseLitersPerUnit: s.dailyUseLitersPerUnit,
    revenueSharePct: round1(
      ((s.effectiveTariffKIdrM3 * s.volWeight) / Math.max(0.1, totalWeightedRev)) *
        100
    ),
    crossSubsidyNote: s.crossSubsidyNote,
  }));

  // 11. 10-Year Dynamic Trajectory
  const timeline: WaterTimelinePoint[] = [];
  for (let y = 1; y <= 10; y++) {
    const tNorm = (y - 1) / 9;
    const reformLift =
      tNorm *
      (p.recycledDesalSharePct * 0.22 +
        (35 - Math.min(35, effectiveNrwPct)) * 0.35 +
        (p.groundwaterRegulationIdx - 40) * 0.14);
    const activeSecurity = round1(
      clamp(waterSecurityPct - 3 + reformLift, 10, 99)
    );
    const activeSanitation = round1(
      clamp(
        safeWaterSanitationPct - 6 + tNorm * (6 + p.pipeSanitationCapexT * 0.9),
        20,
        99.5
      )
    );
    const activeCostRec = round1(
      clamp(
        costRecoveryRatioPct +
          tNorm * ((p.utilityBillingEfficiencyPct - 70) * 0.45 + (30 - effectiveNrwPct) * 0.32),
        25,
        180
      )
    );

    const unreformedSecurity = round1(
      clamp(waterSecurityPct - 4 - tNorm * 22, 8, 88)
    );
    const unreformedSanitation = round1(
      clamp(safeWaterSanitationPct - 5 - tNorm * 9, 18, 85)
    );

    timeline.push({
      year: y,
      label: `Thn ${y}`,
      waterSecurityPct: activeSecurity,
      unreformedSecurityPct: unreformedSecurity,
      safeWaterSanitationPct: activeSanitation,
      unreformedSanitationPct: unreformedSanitation,
      costRecoveryRatioPct: activeCostRec,
    });
  }

  // 12. Water System Status Classification
  let waterSystemStatus: WaterSystemStatus;
  if (
    groundwaterDepletionIdx >= 66 ||
    (p.climateDroughtStressIdx >= 70 && waterSecurityPct <= 35)
  ) {
    waterSystemStatus = "Krisis Air Tanah & Risiko Day Zero";
  } else if (costRecoveryRatioPct <= 82) {
    waterSystemStatus = "Tarif Murah Merata & Defisit PDAM";
  } else if (
    waterSecurityPct >= 72 &&
    safeWaterSanitationPct >= 86 &&
    effectiveNrwPct <= 16
  ) {
    waterSystemStatus = "Ketahanan Air Tinggi & Sanitasi Universal";
  } else {
    waterSystemStatus = "Reformasi NRW & Transisi Tarif";
  }

  let policySummary: string;
  if (waterSystemStatus === "Ketahanan Air Tinggi & Sanitasi Universal") {
    policySummary =
      "Kebocoran pipa rendah, daur ulang air kuat, dan tarif blok progresif berhasil menjaga keberlanjutan akuifer, kesehatan keuangan utilitas, serta melindungi akses air aman bagi warga miskin.";
  } else if (waterSystemStatus === "Krisis Air Tanah & Risiko Day Zero") {
    policySummary =
      "Tekanan kekeringan dan ekstraksi air tanah tanpa pembatasan tegas mendorong penipisan akuifer berbahaya; regulasi sumur dalam, tarif progresif atas, dan penurunan NRW harus segera diterapkan.";
  } else if (waterSystemStatus === "Tarif Murah Merata & Defisit PDAM") {
    policySummary =
      "Pendapatan utilitas tidak mampu menutup biaya produksi dan pemeliharaan jaringan sehingga menghambat perluasan pipa ke permukiman miskin yang justru terpaksa membeli air jerigen jauh lebih mahal.";
  } else {
    policySummary =
      "Reformasi efisiensi jaringan dan struktur tarif progresif mulai menyehatkan utilitas air; percepatan penurunan kebocoran NRW dan subsidi sambungan MBR akan mempercepat sanitasi universal.";
  }

  return {
    waterSecurityPct,
    effectiveNrwPct,
    safeWaterSanitationPct,
    costRecoveryRatioPct,
    groundwaterDepletionIdx,
    poorHouseholdBurdenPct,
    crossSubsidyPoolTrillionIdr,
    healthBenefitTrillionIdr,
    avgConsumptionLitersPerCapita,
    waterSystemStatus,
    segments,
    timeline,
    policySummary,
  };
}

export function buildNrwCostRecoverySweep(
  baseParams: WaterSanitationParams
): NrwCostRecoverySweepPoint[] {
  const nrws = [5, 15, 25, 35, 45, 55, 60];
  return nrws.map((nrw) => {
    const sim = runWaterSanitationSimulation({
      ...baseParams,
      nrwLeakagePct: nrw,
    });
    return {
      nrwLeakagePct: nrw,
      costRecoveryRatioPct: sim.costRecoveryRatioPct,
      waterSecurityPct: sim.waterSecurityPct,
      effectiveNrwPct: sim.effectiveNrwPct,
    };
  });
}

export function buildBlockTariffSweep(
  baseParams: WaterSanitationParams
): BlockTariffSweepPoint[] {
  const tariffs = [4, 8, 12, 16, 20, 25, 30];
  return tariffs.map((t) => {
    const sim = runWaterSanitationSimulation({
      ...baseParams,
      upperBlockTariffKIdrM3: t,
    });
    return {
      upperBlockTariffKIdrM3: t,
      avgConsumptionLitersPerCapita: sim.avgConsumptionLitersPerCapita,
      crossSubsidyPoolTrillionIdr: sim.crossSubsidyPoolTrillionIdr,
      costRecoveryRatioPct: sim.costRecoveryRatioPct,
      poorHouseholdBurdenPct: sim.poorHouseholdBurdenPct,
    };
  });
}

export function buildGroundwaterRegulationSweep(
  baseParams: WaterSanitationParams
): GroundwaterRegulationSweepPoint[] {
  const regs = [10, 25, 40, 55, 70, 85, 95];
  return regs.map((reg) => {
    const highDrought = runWaterSanitationSimulation({
      ...baseParams,
      groundwaterRegulationIdx: reg,
      climateDroughtStressIdx: 85,
    });
    const lowDrought = runWaterSanitationSimulation({
      ...baseParams,
      groundwaterRegulationIdx: reg,
      climateDroughtStressIdx: 30,
    });
    return {
      groundwaterRegulationIdx: reg,
      depletionHighDroughtIdx: highDrought.groundwaterDepletionIdx,
      depletionLowDroughtIdx: lowDrought.groundwaterDepletionIdx,
      securityHighDroughtPct: highDrought.waterSecurityPct,
    };
  });
}

export function loadSavedWaterScenarios(): SavedWaterScenario[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_WATER_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveWaterScenario(
  name: string,
  activeCase: WaterCaseStudy,
  params: WaterSanitationParams,
  result: WaterSanitationResult
): SavedWaterScenario[] {
  const existing = loadSavedWaterScenarios();
  const nextItem: SavedWaterScenario = {
    id: `water_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name,
    caseId: activeCase.id,
    caseLabel: activeCase.shortLabel,
    params: { ...params },
    waterSecurityPct: result.waterSecurityPct,
    effectiveNrwPct: result.effectiveNrwPct,
    safeWaterSanitationPct: result.safeWaterSanitationPct,
    costRecoveryRatioPct: result.costRecoveryRatioPct,
    waterSystemStatus: result.waterSystemStatus,
    createdAt: new Date().toISOString(),
  };
  const updated = [nextItem, ...existing].slice(0, 6);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_WATER_KEY, JSON.stringify(updated));
    } catch {
      // ignore storage quota errors
    }
  }
  return updated;
}

export function deleteWaterScenario(id: string): SavedWaterScenario[] {
  const next = loadSavedWaterScenarios().filter((s) => s.id !== id);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_WATER_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }
  return next;
}

export function clearWaterScenarios(): SavedWaterScenario[] {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(STORAGE_WATER_KEY);
    } catch {
      // ignore storage errors
    }
  }
  return [];
}
