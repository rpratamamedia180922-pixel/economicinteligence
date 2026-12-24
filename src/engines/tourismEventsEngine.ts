export interface TourismEventsParams {
  annualVisitorsMillion: number; // 0.5 - 30 jt org/thn kunjungan wisatawan tahunan
  avgSpendPerVisitMillionIdr: number; // 1.5 - 25 jt Rp rata-rata belanja per kunjungan
  importLeakagePct: number; // 10 - 75 % rasio kebocoran impor & repatriasi laba
  localSmeSharePct: number; // 15 - 85 % porsi belanja yang terserap UMKM & rantai lokal
  carryingCapacityIdx: number; // 20 - 95 poin kapasitas daya dukung lingkungan & infrastruktur
  tourismTaxPerVisitKIdr: number; // 0 - 300 rb Rp tarif pajak wisata / pungutan konservasi
  megaEventCapexTrillionIdr: number; // 0 - 25 Rp T belanja modal publik acara besar (mega-event)
  postEventUtilizationPct: number; // 10 - 95 % tingkat pemanfaatan fasilitas pasca-acara (legacy)
  seasonalityVolatilityIdx: number; // 15 - 90 poin ketimpangan musim puncak vs sepi
  housingPressureSensitivity: number; // 15 - 90 poin sensitivitas inflasi sewa hunian warga lokal
}

export type TourismDestinationStatus =
  | "Wisata Berkualitas & Rantai Lokal Kuat"
  | "Ekspansi Seimbang & Pengelolaan Aktif"
  | "Jebakan Mega-Event & Kebocoran Tinggi"
  | "Overtourism & Tekanan Warga Lokal";

export type TourismSegmentId =
  | "accommodation"
  | "culinary_sme"
  | "transport_tickets"
  | "creative_culture";

export interface TourismSegmentBreakdown {
  segmentId: TourismSegmentId;
  label: string;
  description: string;
  grossSpendTrillionIdr: number;
  leakagePct: number;
  localRetainedTrillionIdr: number;
  jobsThousand: number;
  policyNote: string;
}

export interface TourismTimelinePoint {
  year: number;
  label: string;
  netLocalValueAddedT: number;
  unmanagedValueAddedT: number;
  carryingCapacityPressurePct: number;
  unmanagedPressurePct: number;
  eventFiscalCumulativeT: number;
}

export interface TourismEventsResult {
  effectiveVisitorsMillion: number;
  grossSpendTrillionIdr: number;
  localMultiplier: number;
  netLocalValueAddedTrillionIdr: number;
  carryingCapacityPressurePct: number;
  eventFiscalNetTrillionIdr: number;
  tourismTaxRevenueTrillionIdr: number;
  localJobsThousand: number;
  housingCrowdingOutPct: number;
  importLeakageEffectivePct: number;
  destinationStatus: TourismDestinationStatus;
  segments: TourismSegmentBreakdown[];
  timeline: TourismTimelinePoint[];
  policySummary: string;
}

export interface TourismCaseStudy {
  id: string;
  shortLabel: string;
  episode: string;
  categoryTag: string;
  period: string;
  contextSummary: string;
  structuralLesson: string;
  defaultParams: TourismEventsParams;
}

export interface TourismPreset {
  id: string;
  label: string;
  description: string;
  params: TourismEventsParams;
}

export interface SavedTourismScenario {
  id: string;
  name: string;
  caseId: string;
  caseLabel: string;
  params: TourismEventsParams;
  localMultiplier: number;
  netLocalValueAddedTrillionIdr: number;
  carryingCapacityPressurePct: number;
  eventFiscalNetTrillionIdr: number;
  destinationStatus: TourismDestinationStatus;
  createdAt: string;
}

export interface LeakageMultiplierSweepPoint {
  importLeakagePct: number;
  multiplierStrongSme: number;
  multiplierWeakSme: number;
  netValueStrongSmeT: number;
  netValueWeakSmeT: number;
}

export interface TourismTaxSweepPoint {
  tourismTaxPerVisitKIdr: number;
  carryingCapacityPressurePct: number;
  tourismTaxRevenueTrillionIdr: number;
  effectiveVisitorsMillion: number;
  housingCrowdingOutPct: number;
}

export interface MegaEventCapexSweepPoint {
  megaEventCapexTrillionIdr: number;
  fiscalNetHighUtilT: number;
  fiscalNetLowUtilT: number;
  netValueHighUtilT: number;
  netValueLowUtilT: number;
}

const STORAGE_TOURISM_KEY = "ei_tourism_events_scenarios_v1";

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export const DEFAULT_TOURISM_PARAMS: TourismEventsParams = {
  annualVisitorsMillion: 11.5,
  avgSpendPerVisitMillionIdr: 8.5,
  importLeakagePct: 38,
  localSmeSharePct: 54,
  carryingCapacityIdx: 58,
  tourismTaxPerVisitKIdr: 120,
  megaEventCapexTrillionIdr: 3.5,
  postEventUtilizationPct: 56,
  seasonalityVolatilityIdx: 58,
  housingPressureSensitivity: 64,
};

export const TOURISM_PRESETS: TourismPreset[] = [
  {
    id: "quality_local_chain",
    label: "Wisata Berkualitas & Rantai Lokal",
    description:
      "Wisatawan bernilai belanja tinggi (Rp 18 jt), kebocoran impor rendah (18%), penyerapan UMKM kuat (78%), dan pajak konservasi mengunci nilai tambah bersih.",
    params: {
      annualVisitorsMillion: 7.2,
      avgSpendPerVisitMillionIdr: 18.0,
      importLeakagePct: 18,
      localSmeSharePct: 78,
      carryingCapacityIdx: 80,
      tourismTaxPerVisitKIdr: 210,
      megaEventCapexTrillionIdr: 2.5,
      postEventUtilizationPct: 82,
      seasonalityVolatilityIdx: 32,
      housingPressureSensitivity: 34,
    },
  },
  {
    id: "overtourism_housing_squeeze",
    label: "Overtourism & Tekanan Harga Warga",
    description:
      "Lonjakan kunjungan massal (22 jt org/thn) pada daya dukung rendah (40 pt) tanpa pungutan wisata memicu degradasi lingkungan dan inflasi sewa warga.",
    params: {
      annualVisitorsMillion: 22.0,
      avgSpendPerVisitMillionIdr: 4.5,
      importLeakagePct: 44,
      localSmeSharePct: 42,
      carryingCapacityIdx: 40,
      tourismTaxPerVisitKIdr: 0,
      megaEventCapexTrillionIdr: 2.0,
      postEventUtilizationPct: 48,
      seasonalityVolatilityIdx: 80,
      housingPressureSensitivity: 84,
    },
  },
  {
    id: "white_elephant_mega_event",
    label: "Jebakan Mega-Event & White Elephant",
    description:
      "Belanja modal stadion/sirkuit sangat besar (Rp 20 T) dengan utilisasi pasca-acara hanya 18% dan kebocoran impor tinggi membebani fiskal daerah.",
    params: {
      annualVisitorsMillion: 4.8,
      avgSpendPerVisitMillionIdr: 7.0,
      importLeakagePct: 60,
      localSmeSharePct: 30,
      carryingCapacityIdx: 55,
      tourismTaxPerVisitKIdr: 40,
      megaEventCapexTrillionIdr: 20.0,
      postEventUtilizationPct: 18,
      seasonalityVolatilityIdx: 74,
      housingPressureSensitivity: 48,
    },
  },
  {
    id: "balanced_transition",
    label: "Ekspansi Seimbang & Pengelolaan Aktif",
    description:
      "Pertumbuhan kunjungan terukur dengan kebocoran moderat, pungutan konservasi Rp 120 rb, dan integrasi UMKM bertahap menjaga daya dukung tetap aman.",
    params: {
      annualVisitorsMillion: 8.8,
      avgSpendPerVisitMillionIdr: 10.5,
      importLeakagePct: 32,
      localSmeSharePct: 62,
      carryingCapacityIdx: 72,
      tourismTaxPerVisitKIdr: 120,
      megaEventCapexTrillionIdr: 4.0,
      postEventUtilizationPct: 66,
      seasonalityVolatilityIdx: 44,
      housingPressureSensitivity: 42,
    },
  },
];

export const TOURISM_CASE_STUDIES: TourismCaseStudy[] = [
  {
    id: "idn_bali_overtourism",
    shortLabel: "RI Bali Overtourism",
    episode: "Bali — Wisata Massal, Tekanan Daya Dukung & Pungutan Wisatawan",
    categoryTag: "Studi Kasus Indonesia",
    period: "2019–2025",
    contextSummary:
      "Pulau Bali mencatat pemulihan cepat kunjungan domestik dan mancanegara dengan kontribusi besar terhadap ekspor jasa, namun menghadapi kemacetan, tekanan air bersih, dan kenaikan sewa tanah di kawasan selatan.",
    structuralLesson:
      "Pungutan wisatawan asing yang diarahkan ke infrastruktur lingkungan dan penguatan rantai pasok lokal penting untuk menggeser orientasi dari kuantitas menuju kualitas.",
    defaultParams: { ...DEFAULT_TOURISM_PARAMS },
  },
  {
    id: "idn_mandalika_motogp",
    shortLabel: "RI Mandalika MotoGP",
    episode: "Mandalika — MotoGP & Tantangan Utilisasi Destinasi Super Prioritas",
    categoryTag: "Studi Kasus Indonesia",
    period: "2021–2025",
    contextSummary:
      "Investasi infrastruktur besar kawasan Mandalika mendorong lonjakan singkat akomodasi saat ajang balap internasional, sekaligus menguji konsistensi tingkat hunian sepanjang tahun di luar jadwal event.",
    structuralLesson:
      "Nilai ekonomi bersih acara balap bergantung pada agenda pemanfaatan sirkuit sepanjang tahun dan keterlibatan langsung pemasok pangan, homestay, serta UMKM lokal.",
    defaultParams: {
      annualVisitorsMillion: 3.2,
      avgSpendPerVisitMillionIdr: 7.2,
      importLeakagePct: 52,
      localSmeSharePct: 40,
      carryingCapacityIdx: 54,
      tourismTaxPerVisitKIdr: 35,
      megaEventCapexTrillionIdr: 14.5,
      postEventUtilizationPct: 30,
      seasonalityVolatilityIdx: 78,
      housingPressureSensitivity: 46,
    },
  },
  {
    id: "idn_jogja_bajo_quality",
    shortLabel: "RI Bajo & Yogyakarta",
    episode: "Labuan Bajo & Yogyakarta — Ekraf, UMKM & Kuota Konservasi",
    categoryTag: "Studi Kasus Indonesia",
    period: "2020–2025",
    contextSummary:
      "Perpaduan wisata budaya Yogyakarta dan ekowisata bahari Labuan Bajo menunjukkan potensi penyerapan tenaga kerja lokal tinggi bila rantai nilai kuliner, kerajinan, dan pemandu terlindungi.",
    structuralLesson:
      "Pengaturan kuota konservasi dan peningkatan belanja per wisatawan menjaga kelestarian ekosistem tanpa mengorbankan pendapatan masyarakat sekitar.",
    defaultParams: {
      annualVisitorsMillion: 6.4,
      avgSpendPerVisitMillionIdr: 11.5,
      importLeakagePct: 26,
      localSmeSharePct: 74,
      carryingCapacityIdx: 72,
      tourismTaxPerVisitKIdr: 160,
      megaEventCapexTrillionIdr: 3.0,
      postEventUtilizationPct: 72,
      seasonalityVolatilityIdx: 42,
      housingPressureSensitivity: 40,
    },
  },
  {
    id: "jpn_kyoto_overtourism",
    shortLabel: "Jepang & Kyoto",
    episode: "Jepang — Rekor Wisatawan, Pajak Menginap & Rantai Pasok Kuat",
    categoryTag: "Benchmark Global",
    period: "2018–2025",
    contextSummary:
      "Pelemahan yen memicu rekor kunjungan wisatawan mancanegara ke Kyoto dan Tokyo dengan retensi belanja domestik sangat tinggi, namun mendorong kepadatan di situs warisan budaya dan transportasi umum.",
    structuralLesson:
      "Kebocoran impor rendah menghasilkan efek pengganda ekonomi besar, tetapi pajak menginap progresif dan penyebaran destinasi tetap diperlukan agar kualitas hidup warga terjaga.",
    defaultParams: {
      annualVisitorsMillion: 19.5,
      avgSpendPerVisitMillionIdr: 19.5,
      importLeakagePct: 16,
      localSmeSharePct: 76,
      carryingCapacityIdx: 78,
      tourismTaxPerVisitKIdr: 190,
      megaEventCapexTrillionIdr: 6.5,
      postEventUtilizationPct: 80,
      seasonalityVolatilityIdx: 54,
      housingPressureSensitivity: 62,
    },
  },
  {
    id: "eu_venice_barcelona",
    shortLabel: "Venesia & Barcelona",
    episode: "Venesia & Barcelona — Pajak Wisata, Kuota & Regulasi Sewa Singkat",
    categoryTag: "Benchmark Global",
    period: "2017–2025",
    contextSummary:
      "Kedua kota bersejarah di Eropa menghadapi lonjakan wisatawan harian dan sewa jangka pendek yang mengerek biaya hunian penduduk lokal sehingga menerapkan pungutan masuk dan pembatasan lisensi hunian.",
    structuralLesson:
      "Tanpa instrumen fiskal Pigouvian dan pengendalian alih fungsi hunian, lonjakan pendapatan pariwisata bruto bisa diikuti penurunan kesejahteraan warga setempat.",
    defaultParams: {
      annualVisitorsMillion: 21.0,
      avgSpendPerVisitMillionIdr: 11.0,
      importLeakagePct: 30,
      localSmeSharePct: 56,
      carryingCapacityIdx: 48,
      tourismTaxPerVisitKIdr: 220,
      megaEventCapexTrillionIdr: 2.0,
      postEventUtilizationPct: 70,
      seasonalityVolatilityIdx: 76,
      housingPressureSensitivity: 86,
    },
  },
  {
    id: "glo_olympics_white_elephant",
    shortLabel: "Olimpiade & Piala Dunia",
    episode: "Benchmark Global — Biaya Modal Mega-Event & Risiko White Elephant",
    categoryTag: "Benchmark Global",
    period: "2004–2024",
    contextSummary:
      "Sejumlah kota tuan rumah Olimpiade dan Piala Dunia mencatat pembengkakan biaya modal dan beban pemeliharaan stadion pasca-acara yang melampaui tambahan devisa wisata jangka pendek.",
    structuralLesson:
      "Menggunakan infrastruktur yang sudah ada dan merancang konversi fasilitas pasca-acara sejak awal menjadi pembeda utama antara warisan ekonomi positif dan defisit fiskal kronis.",
    defaultParams: {
      annualVisitorsMillion: 9.0,
      avgSpendPerVisitMillionIdr: 12.0,
      importLeakagePct: 48,
      localSmeSharePct: 38,
      carryingCapacityIdx: 64,
      tourismTaxPerVisitKIdr: 80,
      megaEventCapexTrillionIdr: 22.0,
      postEventUtilizationPct: 24,
      seasonalityVolatilityIdx: 82,
      housingPressureSensitivity: 60,
    },
  },
];

export function runTourismEventsSimulation(
  rawParams: TourismEventsParams
): TourismEventsResult {
  const p: TourismEventsParams = {
    annualVisitorsMillion: clamp(rawParams.annualVisitorsMillion, 0.5, 30),
    avgSpendPerVisitMillionIdr: clamp(
      rawParams.avgSpendPerVisitMillionIdr,
      1.5,
      25
    ),
    importLeakagePct: clamp(rawParams.importLeakagePct, 10, 75),
    localSmeSharePct: clamp(rawParams.localSmeSharePct, 15, 85),
    carryingCapacityIdx: clamp(rawParams.carryingCapacityIdx, 20, 95),
    tourismTaxPerVisitKIdr: clamp(rawParams.tourismTaxPerVisitKIdr, 0, 300),
    megaEventCapexTrillionIdr: clamp(
      rawParams.megaEventCapexTrillionIdr,
      0,
      25
    ),
    postEventUtilizationPct: clamp(rawParams.postEventUtilizationPct, 10, 95),
    seasonalityVolatilityIdx: clamp(rawParams.seasonalityVolatilityIdx, 15, 90),
    housingPressureSensitivity: clamp(
      rawParams.housingPressureSensitivity,
      15,
      90
    ),
  };

  // 1. Pigouvian Tourist Tax Effect on Arrivals (high-spend tourists less price elastic)
  const taxDeterrenceFactor = clamp(
    1 -
      (p.tourismTaxPerVisitKIdr / 1000) *
        clamp(1.3 - p.avgSpendPerVisitMillionIdr / 28, 0.45, 1.15),
    0.48,
    1.0
  );
  const effectiveVisitorsMillion = round2(
    p.annualVisitorsMillion * taxDeterrenceFactor
  );

  // 2. Gross Direct Tourism Expenditure (million visitors * million IDR = trillion IDR)
  const grossSpendTrillionIdr = round2(
    effectiveVisitorsMillion * p.avgSpendPerVisitMillionIdr
  );

  // 3. Import Leakage & Local Keynesian Multiplier
  const importLeakageEffectivePct = round1(
    clamp(p.importLeakagePct - (p.localSmeSharePct - 50) * 0.14, 8, 82)
  );
  const retentionRate = clamp(
    (1 - importLeakageEffectivePct / 100) *
      (0.55 + (p.localSmeSharePct / 100) * 0.55),
    0.14,
    0.92
  );
  const localMultiplier = round2(
    clamp(1 / (1 - 0.62 * retentionRate), 1.08, 2.55)
  );

  // 4. Carrying Capacity Pressure & Overtourism Externality
  const capacityLimitMillion = 2.5 + (p.carryingCapacityIdx / 100) * 19.5;
  const seasonalityLoad = 0.84 + (p.seasonalityVolatilityIdx / 100) * 0.42;
  const carryingCapacityPressurePct = round1(
    clamp(
      ((effectiveVisitorsMillion * seasonalityLoad) / capacityLimitMillion) *
        100,
      10,
      220
    )
  );

  // 5. Tourism Tax / Conservation Revenue (Rp T / yr)
  const tourismTaxRevenueTrillionIdr = round2(
    (effectiveVisitorsMillion * p.tourismTaxPerVisitKIdr) / 1000
  );

  // 6. Overtourism Cost & Housing Crowding-Out
  const excessPressure = Math.max(0, carryingCapacityPressurePct - 72);
  const overtourismCostT =
    Math.pow(excessPressure / 40, 1.5) * 4.5 +
    grossSpendTrillionIdr * (p.seasonalityVolatilityIdx / 100) * 0.035;
  const netExternalityCostT = Math.max(
    0.2,
    overtourismCostT - tourismTaxRevenueTrillionIdr * 0.62
  );

  const housingCrowdingOutPct = round1(
    clamp(
      (carryingCapacityPressurePct / 100) *
        (p.housingPressureSensitivity / 100) *
        34 -
        p.tourismTaxPerVisitKIdr * 0.025,
      1.5,
      58.0
    )
  );

  // 7. Mega-Event Annualized Fiscal Net Balance (White Elephant Risk)
  const annualizedCostT =
    p.megaEventCapexTrillionIdr *
    (0.088 + 0.056 * (1 - p.postEventUtilizationPct / 100));
  const legacyReturnT =
    p.megaEventCapexTrillionIdr *
    (0.028 + 0.145 * (p.postEventUtilizationPct / 100)) *
    (0.65 + retentionRate * 0.55);
  const eventFiscalNetTrillionIdr = round2(
    clamp(legacyReturnT - annualizedCostT, -12, 12)
  );

  // 8. Net Local Value Added & Local Employment
  const localDirectRetainedT = grossSpendTrillionIdr * retentionRate;
  const netLocalValueAddedTrillionIdr = round2(
    clamp(
      localDirectRetainedT * localMultiplier -
        netExternalityCostT +
        eventFiscalNetTrillionIdr * 0.45,
      -20,
      450
    )
  );

  const localJobsThousand = Math.round(
    clamp(
      localDirectRetainedT *
        localMultiplier *
        (2.8 + (p.localSmeSharePct / 100) * 3.4),
      8,
      2600
    )
  );

  // 9. 4 Tourism Ecosystem Segments Breakdown
  const rawSegments: Array<{
    segmentId: TourismSegmentBreakdown["segmentId"];
    label: string;
    description: string;
    spendWeight: number;
    leakageAdjust: number;
    jobIntensity: number;
    policyNote: string;
  }> = [
    {
      segmentId: "accommodation",
      label: "Akomodasi & Perhotelan",
      description:
        "Hotel, vila, dan homestay; kebocoran tinggi bila didominasi jaringan asing dan lahan sewa spekulatif.",
      spendWeight: 0.34,
      leakageAdjust: 12,
      jobIntensity: 3.1,
      policyNote:
        "Atur izin sewa jangka pendek dan dorong kemitraan homestay/vila milik warga lokal.",
    },
    {
      segmentId: "culinary_sme",
      label: "Kuliner, Pertanian & UMKM Lokal",
      description:
        "Restoran, kopi, pasar lokal, dan pemasok pangan daerah dengan efek pengganda domestik tertinggi.",
      spendWeight: 0.28,
      leakageAdjust: -14,
      jobIntensity: 5.8,
      policyNote:
        "Rantai pasok pangan lokal menjadi penahan kebocoran impor paling efektif.",
    },
    {
      segmentId: "transport_tickets",
      label: "Transportasi, Penerbangan & Tiket",
      description:
        "Maskapai, BBM, dan operator transportasi; porsi impor bahan bakar dan armada cenderung besar.",
      spendWeight: 0.22,
      leakageAdjust: 18,
      jobIntensity: 2.2,
      policyNote:
        "Integrasi angkutan umum wisata menekan biaya eksternal kemacetan di kawasan puncak.",
    },
    {
      segmentId: "creative_culture",
      label: "Ekraf, Budaya & Jasa Pemandu",
      description:
        "Seni pertunjukan, kerajinan, atraksi alam, dan pemandu wisata berlisensi dengan retensi nilai tinggi.",
      spendWeight: 0.16,
      leakageAdjust: -18,
      jobIntensity: 6.4,
      policyNote:
        "Insentif HKI dan kurasi atraksi budaya mendongkrak lama tinggal serta belanja per turis.",
    },
  ];

  const segments: TourismSegmentBreakdown[] = rawSegments.map((s) => {
    const segGross = round2(grossSpendTrillionIdr * s.spendWeight);
    const segLeakage = round1(
      clamp(importLeakageEffectivePct + s.leakageAdjust, 6, 86)
    );
    const segRetained = round2(segGross * (1 - segLeakage / 100));
    const segJobs = Math.round(
      clamp(segRetained * s.jobIntensity * (0.8 + p.localSmeSharePct / 160), 2, 1200)
    );
    return {
      segmentId: s.segmentId,
      label: s.label,
      description: s.description,
      grossSpendTrillionIdr: segGross,
      leakagePct: segLeakage,
      localRetainedTrillionIdr: segRetained,
      jobsThousand: segJobs,
      policyNote: s.policyNote,
    };
  });

  // 10. 10-Year Dynamic Trajectory (Active Policy vs Unmanaged Overtourism)
  const timeline: TourismTimelinePoint[] = [];
  let cumulativeEventFiscal = 0;
  for (let y = 1; y <= 10; y++) {
    const tNorm = (y - 1) / 9;
    // Years 1-2 spike capex; Years 3+ realize legacy utilization vs maintenance drag
    const yearlyEventFlow =
      y <= 2
        ? -p.megaEventCapexTrillionIdr * 0.24 +
          p.megaEventCapexTrillionIdr * 0.16 * retentionRate
        : eventFiscalNetTrillionIdr;
    cumulativeEventFiscal = round2(cumulativeEventFiscal + yearlyEventFlow);

    const activeValueGrowth =
      tNorm *
      (tourismTaxRevenueTrillionIdr * 1.15 +
        (localMultiplier - 1.2) * 14 +
        eventFiscalNetTrillionIdr * 0.8);
    const activeVal = round2(
      clamp(netLocalValueAddedTrillionIdr + activeValueGrowth, -25, 520)
    );
    const activePressure = round1(
      clamp(
        carryingCapacityPressurePct -
          tNorm * ((p.tourismTaxPerVisitKIdr / 300) * 26 - (100 - p.carryingCapacityIdx) * 0.1),
        12,
        220
      )
    );

    const unmanagedVal = round2(
      clamp(
        netLocalValueAddedTrillionIdr * (0.94 - tNorm * 0.22) - tNorm * 5.5,
        -30,
        420
      )
    );
    const unmanagedPressure = round1(
      clamp(carryingCapacityPressurePct + 8 + tNorm * 34, 24, 235)
    );

    timeline.push({
      year: y,
      label: `Thn ${y}`,
      netLocalValueAddedT: activeVal,
      unmanagedValueAddedT: unmanagedVal,
      carryingCapacityPressurePct: activePressure,
      unmanagedPressurePct: unmanagedPressure,
      eventFiscalCumulativeT: cumulativeEventFiscal,
    });
  }

  // 11. Destination Status Regime Classification
  let destinationStatus: TourismDestinationStatus;
  if (
    carryingCapacityPressurePct >= 102 ||
    housingCrowdingOutPct >= 26
  ) {
    destinationStatus = "Overtourism & Tekanan Warga Lokal";
  } else if (
    (p.megaEventCapexTrillionIdr >= 10 && p.postEventUtilizationPct <= 40) ||
    eventFiscalNetTrillionIdr <= -0.8 ||
    importLeakageEffectivePct >= 52
  ) {
    destinationStatus = "Jebakan Mega-Event & Kebocoran Tinggi";
  } else if (
    localMultiplier >= 1.52 &&
    carryingCapacityPressurePct <= 78 &&
    importLeakageEffectivePct <= 28
  ) {
    destinationStatus = "Wisata Berkualitas & Rantai Lokal Kuat";
  } else {
    destinationStatus = "Ekspansi Seimbang & Pengelolaan Aktif";
  }

  let policySummary: string;
  if (destinationStatus === "Wisata Berkualitas & Rantai Lokal Kuat") {
    policySummary =
      "Kebocoran impor rendah yang berpadu dengan penyerapan UMKM lokal tinggi menghasilkan efek pengganda kuat, sementara pajak konservasi menjaga daya dukung destinasi dan harga hunian warga tetap sehat.";
  } else if (destinationStatus === "Overtourism & Tekanan Warga Lokal") {
    policySummary =
      "Tekanan kunjungan melampaui daya dukung lingkungan atau memicu inflasi sewa hunian tajam bagi penduduk lokal; tarif pajak wisata Pigouvian, kuota harian, dan pemerataan musim sangat diperlukan.";
  } else if (destinationStatus === "Jebakan Mega-Event & Kebocoran Tinggi") {
    policySummary =
      "Beban modal mega-event dengan utilisasi pasca-acara rendah atau kebocoran impor yang besar menggerus manfaat bersih lokal dan berisiko meninggalkan fasilitas menganggur (white elephant).";
  } else {
    policySummary =
      "Ekonomi destinasi tumbuh terkendali; menurunkan kebocoran impor, memperkuat pemasok lokal, dan mengoptimalkan pemanfaatan acara pasca-event dapat meningkatkan nilai tambah bersih secara signifikan.";
  }

  return {
    effectiveVisitorsMillion,
    grossSpendTrillionIdr,
    localMultiplier,
    netLocalValueAddedTrillionIdr,
    carryingCapacityPressurePct,
    eventFiscalNetTrillionIdr,
    tourismTaxRevenueTrillionIdr,
    localJobsThousand,
    housingCrowdingOutPct,
    importLeakageEffectivePct,
    destinationStatus,
    segments,
    timeline,
    policySummary,
  };
}

export function buildLeakageMultiplierSweep(
  baseParams: TourismEventsParams
): LeakageMultiplierSweepPoint[] {
  const leakages = [10, 20, 30, 40, 50, 60, 75];
  return leakages.map((leak) => {
    const strong = runTourismEventsSimulation({
      ...baseParams,
      importLeakagePct: leak,
      localSmeSharePct: 78,
    });
    const weak = runTourismEventsSimulation({
      ...baseParams,
      importLeakagePct: leak,
      localSmeSharePct: 24,
    });
    return {
      importLeakagePct: leak,
      multiplierStrongSme: strong.localMultiplier,
      multiplierWeakSme: weak.localMultiplier,
      netValueStrongSmeT: strong.netLocalValueAddedTrillionIdr,
      netValueWeakSmeT: weak.netLocalValueAddedTrillionIdr,
    };
  });
}

export function buildTourismTaxSweep(
  baseParams: TourismEventsParams
): TourismTaxSweepPoint[] {
  const taxes = [0, 50, 100, 150, 200, 250, 300];
  return taxes.map((tax) => {
    const sim = runTourismEventsSimulation({
      ...baseParams,
      tourismTaxPerVisitKIdr: tax,
    });
    return {
      tourismTaxPerVisitKIdr: tax,
      carryingCapacityPressurePct: sim.carryingCapacityPressurePct,
      tourismTaxRevenueTrillionIdr: sim.tourismTaxRevenueTrillionIdr,
      effectiveVisitorsMillion: sim.effectiveVisitorsMillion,
      housingCrowdingOutPct: sim.housingCrowdingOutPct,
    };
  });
}

export function buildMegaEventCapexSweep(
  baseParams: TourismEventsParams
): MegaEventCapexSweepPoint[] {
  const capexValues = [0, 4, 8, 12, 16, 20, 25];
  return capexValues.map((capex) => {
    const highUtil = runTourismEventsSimulation({
      ...baseParams,
      megaEventCapexTrillionIdr: capex,
      postEventUtilizationPct: 85,
    });
    const lowUtil = runTourismEventsSimulation({
      ...baseParams,
      megaEventCapexTrillionIdr: capex,
      postEventUtilizationPct: 20,
    });
    return {
      megaEventCapexTrillionIdr: capex,
      fiscalNetHighUtilT: highUtil.eventFiscalNetTrillionIdr,
      fiscalNetLowUtilT: lowUtil.eventFiscalNetTrillionIdr,
      netValueHighUtilT: highUtil.netLocalValueAddedTrillionIdr,
      netValueLowUtilT: lowUtil.netLocalValueAddedTrillionIdr,
    };
  });
}

export function loadSavedTourismScenarios(): SavedTourismScenario[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_TOURISM_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveTourismScenario(
  name: string,
  activeCase: TourismCaseStudy,
  params: TourismEventsParams,
  result: TourismEventsResult
): SavedTourismScenario[] {
  const existing = loadSavedTourismScenarios();
  const nextItem: SavedTourismScenario = {
    id: `tourism_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name,
    caseId: activeCase.id,
    caseLabel: activeCase.shortLabel,
    params: { ...params },
    localMultiplier: result.localMultiplier,
    netLocalValueAddedTrillionIdr: result.netLocalValueAddedTrillionIdr,
    carryingCapacityPressurePct: result.carryingCapacityPressurePct,
    eventFiscalNetTrillionIdr: result.eventFiscalNetTrillionIdr,
    destinationStatus: result.destinationStatus,
    createdAt: new Date().toISOString(),
  };
  const updated = [nextItem, ...existing].slice(0, 6);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_TOURISM_KEY, JSON.stringify(updated));
    } catch {
      // ignore storage quota errors
    }
  }
  return updated;
}

export function deleteTourismScenario(id: string): SavedTourismScenario[] {
  const next = loadSavedTourismScenarios().filter((s) => s.id !== id);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_TOURISM_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }
  return next;
}

export function clearTourismScenarios(): SavedTourismScenario[] {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(STORAGE_TOURISM_KEY);
    } catch {
      // ignore storage errors
    }
  }
  return [];
}
