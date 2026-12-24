export interface CreativeIpParams {
  ipEnforcement: number; // 15 - 95 poin kekuatan penegakan hak cipta
  piracyLeakage: number; // 5 - 70 % tingkat kebocoran pembajakan awal
  originalIpShare: number; // 10 - 85 % pangsa kepemilikan IP orisinal vs subkontrak
  platformTakeRate: number; // 10 - 45 % potongan komisi platform global
  ipFinancingAccess: number; // 10 - 90 poin akses kredit agunan HKI / PP 24
  localizationExport: number; // 15 - 95 poin kesiapan lokalisasi & ekspor global
  talentSkillDensity: number; // 20 - 95 poin kepadatan talenta desain, kode & audio
  aiRemixEfficiency: number; // 10 - 90 poin efisiensi AI generatif & fleksibilitas lisensi
  royaltyTransparency: number; // 15 - 95 poin transparansi kolektif royalti (LMKN/audit)
  crossBorderTaxFriction: number; // 5 - 45 % friksi pajak ganda & pembayaran lintas batas
}

export type CreativeEcosystemStatus =
  | "Ekspor IP Berdaya Saing Global"
  | "Transisi Ekosistem IP Orisinal"
  | "Regulasi Kaku Penekan Inovasi"
  | "Jebakan Subkontrak & Kebocoran";

export interface CreativeSubsectorBreakdown {
  subsectorId: "games" | "animation" | "music" | "design_saas";
  label: string;
  examples: string;
  piracyLossUsd: number;
  platformCutUsd: number;
  crossBorderTaxUsd: number;
  foreignIpRentUsd: number;
  localNetCaptureUsd: number;
}

export interface CreativeTimelinePoint {
  year: number;
  label: string;
  exportWithIpUsd: number;
  exportSubcontractUsd: number;
  midTierCreatorIdx: number;
  localCapturePct: number;
}

export interface CreativeIpResult {
  creativeExportBillionUsd: number;
  localIpValueCapturePct: number;
  midTierCreatorIdx: number;
  cumulativeInnovationIdx: number;
  effectivePiracyPct: number;
  netCreatorWelfareIdx: number;
  ecosystemStatus: CreativeEcosystemStatus;
  subsectors: CreativeSubsectorBreakdown[];
  timeline: CreativeTimelinePoint[];
  policySummary: string;
}

export interface CreativeCaseStudy {
  id: string;
  shortLabel: string;
  episode: string;
  categoryTag: string;
  period: string;
  contextSummary: string;
  structuralLesson: string;
  defaultParams: CreativeIpParams;
}

export interface CreativePreset {
  id: string;
  label: string;
  description: string;
  params: CreativeIpParams;
}

export interface SavedCreativeScenario {
  id: string;
  name: string;
  caseId: string;
  caseLabel: string;
  params: CreativeIpParams;
  creativeExportBillionUsd: number;
  localIpValueCapturePct: number;
  midTierCreatorIdx: number;
  cumulativeInnovationIdx: number;
  ecosystemStatus: CreativeEcosystemStatus;
  createdAt: string;
}

export interface IpTradeoffSweepPoint {
  ipEnforcement: number;
  netCreatorWelfareIdx: number;
  cumulativeInnovationIdx: number;
  effectivePiracyPct: number;
}

export interface OriginalIpExportSweepPoint {
  originalIpShare: number;
  creativeExportBillionUsd: number;
  localIpValueCapturePct: number;
}

export interface TakeRateWelfareSweepPoint {
  platformTakeRate: number;
  midTierHighTaxIdx: number;
  midTierLowTaxIdx: number;
  localCaptureHighTaxPct: number;
  localCaptureLowTaxPct: number;
}

const STORAGE_CREATIVE_KEY = "ei_creative_ip_scenarios_v1";

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export const DEFAULT_CREATIVE_PARAMS: CreativeIpParams = {
  ipEnforcement: 54,
  piracyLeakage: 34,
  originalIpShare: 28,
  platformTakeRate: 28,
  ipFinancingAccess: 36,
  localizationExport: 48,
  talentSkillDensity: 66,
  aiRemixEfficiency: 52,
  royaltyTransparency: 46,
  crossBorderTaxFriction: 22,
};

export const CREATIVE_PRESETS: CreativePreset[] = [
  {
    id: "subcontract_trap",
    label: "Jebakan Subkontrak (Margin Tipis)",
    description:
      "Studio lokal menjadi vendor outsourcing bagi pemegang IP luar negeri tanpa kepemilikan royalti jangka panjang.",
    params: {
      ipEnforcement: 42,
      piracyLeakage: 46,
      originalIpShare: 14,
      platformTakeRate: 34,
      ipFinancingAccess: 20,
      localizationExport: 32,
      talentSkillDensity: 62,
      aiRemixEfficiency: 40,
      royaltyTransparency: 34,
      crossBorderTaxFriction: 28,
    },
  },
  {
    id: "original_ip_expansion",
    label: "Ekspansi IP Orisinal & Kredit HKI",
    description:
      "Implementasi efektif pembiayaan agunan HKI (PP 24/2022), lokalisasi ekspor global, dan penegakan hak cipta berimbang.",
    params: {
      ipEnforcement: 73,
      piracyLeakage: 16,
      originalIpShare: 74,
      platformTakeRate: 22,
      ipFinancingAccess: 78,
      localizationExport: 82,
      talentSkillDensity: 80,
      aiRemixEfficiency: 74,
      royaltyTransparency: 78,
      crossBorderTaxFriction: 11,
    },
  },
  {
    id: "superstar_takerate_squeeze",
    label: "Ketimpangan Superstar & Take-Rate 40%",
    description:
      "Komisi platform tinggi dan transparansi royalti lemah menekan pendapatan kreator/studio menengah.",
    params: {
      ipEnforcement: 60,
      piracyLeakage: 26,
      originalIpShare: 44,
      platformTakeRate: 40,
      ipFinancingAccess: 35,
      localizationExport: 55,
      talentSkillDensity: 68,
      aiRemixEfficiency: 58,
      royaltyTransparency: 24,
      crossBorderTaxFriction: 32,
    },
  },
  {
    id: "overrigid_ip_lock",
    label: "Regulasi HKI Kaku (Hambat Inovasi)",
    description:
      "Penegakan hak cipta ekstrem tanpa ruang wajar (fair use/lisensi remix) menekan studio indie dan inovasi kumulatif.",
    params: {
      ipEnforcement: 94,
      piracyLeakage: 12,
      originalIpShare: 45,
      platformTakeRate: 30,
      ipFinancingAccess: 42,
      localizationExport: 52,
      talentSkillDensity: 64,
      aiRemixEfficiency: 22,
      royaltyTransparency: 55,
      crossBorderTaxFriction: 20,
    },
  },
];

export const CREATIVE_CASE_STUDIES: CreativeCaseStudy[] = [
  {
    id: "idn_games_animation",
    shortLabel: "RI Gim & Animasi",
    episode: "Indonesia — Klaster Gim & Animasi (Bandung–Yogyakarta–Batam)",
    categoryTag: "Studi Kasus Indonesia",
    period: "2019–2025",
    contextSummary:
      "SDM artist & programmer kompetitif secara global, namun mayoritas studio masih bergantung pada kontrak subkontrak karena keterbatasan modal agunan HKI dan lokalisasi.",
    structuralLesson:
      "Operasionalisasi PP 24/2022 tentang pembiayaan berbasis kekayaan intelektual krusial untuk menggeser studio dari vendor lepas menjadi pemilik IP global.",
    defaultParams: { ...DEFAULT_CREATIVE_PARAMS },
  },
  {
    id: "idn_music_lmkn",
    shortLabel: "RI Musik & Royalti",
    episode: "Indonesia — Ekosistem Musik, Streaming & Kolektif Royalti (LMKN)",
    categoryTag: "Studi Kasus Indonesia",
    period: "2020–2025",
    contextSummary:
      "Pendapatan musik digital tumbuh pesat, tetapi transparansi distribusi royalti kolektif, pembajakan konten turunan, dan dominasi potongan platform membatasi kreator menengah.",
    structuralLesson:
      "Audit digital manifes pemutaran (log streaming & tempat usaha) menaikkan porsi penerimaan pencipta lagu lokal tanpa harus menaikkan tarif konsumen.",
    defaultParams: {
      ipEnforcement: 48,
      piracyLeakage: 38,
      originalIpShare: 52,
      platformTakeRate: 34,
      ipFinancingAccess: 28,
      localizationExport: 42,
      talentSkillDensity: 72,
      aiRemixEfficiency: 50,
      royaltyTransparency: 32,
      crossBorderTaxFriction: 24,
    },
  },
  {
    id: "kor_hallyu_ip",
    shortLabel: "Korea Selatan (IP Hallyu)",
    episode: "Korea Selatan — Ekspor IP Terpadu (Webtoon, Gim & K-Pop)",
    categoryTag: "Benchmark Global",
    period: "2014–2025",
    contextSummary:
      "Kombinasi kepemilikan IP penuh, dana penjaminan konten budaya KOCCA, penegakan HKI seimbang, serta lokalisasi lintas bahasa mendorong ekspor konten melampaui belasan miliar dolar.",
    structuralLesson:
      "Pendanaan HKI negara yang dikelola profesional menurunkan risiko awal studio menengah sehingga berani membiayai IP orisinal berorientasi ekspor.",
    defaultParams: {
      ipEnforcement: 76,
      piracyLeakage: 14,
      originalIpShare: 78,
      platformTakeRate: 24,
      ipFinancingAccess: 82,
      localizationExport: 90,
      talentSkillDensity: 86,
      aiRemixEfficiency: 76,
      royaltyTransparency: 80,
      crossBorderTaxFriction: 10,
    },
  },
  {
    id: "jpn_anime_franchise",
    shortLabel: "Jepang (Franchise IP)",
    episode: "Jepang — Komite Produksi Anime, Manga & Lisensi Karakter",
    categoryTag: "Benchmark Global",
    period: "2010–2025",
    contextSummary:
      "Kepemilikan IP lintas media (komik → animasi → gim → merchandise) memaksimalkan nilai umur panjang karakter meski biaya produksi awal besar dan regulasi HKI ketat.",
    structuralLesson:
      "Ekspansi lintas media (transmedia) melipatgandakan nilai setiap IP yang berhasil, namun ketergantungan komite besar dapat menyulitkan kreator independen.",
    defaultParams: {
      ipEnforcement: 84,
      piracyLeakage: 16,
      originalIpShare: 82,
      platformTakeRate: 26,
      ipFinancingAccess: 74,
      localizationExport: 80,
      talentSkillDensity: 88,
      aiRemixEfficiency: 54,
      royaltyTransparency: 76,
      crossBorderTaxFriction: 12,
    },
  },
  {
    id: "ind_digital_services",
    shortLabel: "India (Jasa & SaaS)",
    episode: "India — Ekspor Jasa Digital, Desain & Transisi ke Produk SaaS",
    categoryTag: "Benchmark Global",
    period: "2015–2025",
    contextSummary:
      "Memulai dari ekspor jasa outsourcing TI skala raksasa lalu perlahan membangun produk SaaS dan IP perangkat lunak sendiri dengan friksi pajak ekspor yang ditekan.",
    structuralLesson:
      "Skala talenta dan efisiensi ekspor jasa digital menjadi pijakan uang tunai (cash cow) untuk membiayai pengembangan IP mandiri ber-margin tinggi.",
    defaultParams: {
      ipEnforcement: 64,
      piracyLeakage: 22,
      originalIpShare: 46,
      platformTakeRate: 18,
      ipFinancingAccess: 66,
      localizationExport: 84,
      talentSkillDensity: 90,
      aiRemixEfficiency: 82,
      royaltyTransparency: 68,
      crossBorderTaxFriction: 13,
    },
  },
  {
    id: "nordic_indie_games",
    shortLabel: "Nordik (Gim Indie)",
    episode: "Swedia & Finlandia — Klaster Studio Gim Independen Global",
    categoryTag: "Benchmark Global",
    period: "2012–2025",
    contextSummary:
      "Studio kecil berukuran 10–40 orang menembus pasar dunia berkat standar teknis tinggi, akses modal awal ramah HKI, dan potongan pajak lintas batas Uni Eropa rendah.",
    structuralLesson:
      "Dengan pembajakan sangat rendah, transparansi royalti tinggi, dan akses pasar global bebas hambatan, negara berpenduduk kecil pun mampu menjadi eksportir IP kelas dunia.",
    defaultParams: {
      ipEnforcement: 74,
      piracyLeakage: 8,
      originalIpShare: 84,
      platformTakeRate: 24,
      ipFinancingAccess: 78,
      localizationExport: 92,
      talentSkillDensity: 91,
      aiRemixEfficiency: 78,
      royaltyTransparency: 88,
      crossBorderTaxFriction: 8,
    },
  },
];

export function runCreativeIpSimulation(
  rawParams: CreativeIpParams
): CreativeIpResult {
  const p: CreativeIpParams = {
    ipEnforcement: clamp(rawParams.ipEnforcement, 15, 95),
    piracyLeakage: clamp(rawParams.piracyLeakage, 5, 70),
    originalIpShare: clamp(rawParams.originalIpShare, 10, 85),
    platformTakeRate: clamp(rawParams.platformTakeRate, 10, 45),
    ipFinancingAccess: clamp(rawParams.ipFinancingAccess, 10, 90),
    localizationExport: clamp(rawParams.localizationExport, 15, 95),
    talentSkillDensity: clamp(rawParams.talentSkillDensity, 20, 95),
    aiRemixEfficiency: clamp(rawParams.aiRemixEfficiency, 10, 90),
    royaltyTransparency: clamp(rawParams.royaltyTransparency, 15, 95),
    crossBorderTaxFriction: clamp(rawParams.crossBorderTaxFriction, 5, 45),
  };

  // Effective piracy after enforcement and legal streaming transparency
  const effectivePiracyPct = round1(
    clamp(
      p.piracyLeakage *
        (1 - p.ipEnforcement / 158) *
        (1 - p.royaltyTransparency / 340),
      2.2,
      58.0
    )
  );

  // Landes-Posner copyright trade-off:
  // Overly rigid IP enforcement (>74) restricts cumulative follow-on innovation & remixing
  const overProtectionDrag =
    p.ipEnforcement > 74 ? Math.pow(p.ipEnforcement - 74, 1.32) * 0.72 : 0;
  const cumulativeInnovationIdx = round1(
    clamp(
      34 +
        p.talentSkillDensity * 0.28 +
        p.aiRemixEfficiency * 0.26 +
        Math.min(p.ipEnforcement, 74) * 0.16 -
        overProtectionDrag -
        effectivePiracyPct * 0.2,
      12,
      96
    )
  );

  // 4 Subsector USD 100 Gross Revenue Value-Chain Decomposition
  const subsectorSpecs: Array<{
    subsectorId: CreativeSubsectorBreakdown["subsectorId"];
    label: string;
    examples: string;
    piracyMult: number;
    takeMult: number;
    ipRentWeight: number;
  }> = [
    {
      subsectorId: "games",
      label: "Gim & Interaktif",
      examples: "Gim PC/konsol, mobile indie, aset 3D",
      piracyMult: 0.78,
      takeMult: 1.08,
      ipRentWeight: 0.34,
    },
    {
      subsectorId: "animation",
      label: "Animasi & Film IP",
      examples: "Serial animasi, VFX, lisensi karakter",
      piracyMult: 1.15,
      takeMult: 0.92,
      ipRentWeight: 0.42,
    },
    {
      subsectorId: "music",
      label: "Musik & Audio Digital",
      examples: "Streaming royalti, sinkronisasi film, podcast",
      piracyMult: 1.24,
      takeMult: 1.18,
      ipRentWeight: 0.28,
    },
    {
      subsectorId: "design_saas",
      label: "Desain, SaaS & Konten",
      examples: "UI/UX global, perangkat lunak kreatif, periklanan",
      piracyMult: 0.56,
      takeMult: 0.68,
      ipRentWeight: 0.24,
    },
  ];

  const subsectors: CreativeSubsectorBreakdown[] = subsectorSpecs.map((spec) => {
    const piracyLossUsd = round1(
      clamp(effectivePiracyPct * 0.62 * spec.piracyMult, 1.5, 42)
    );
    const distributable = Math.max(25, 100 - piracyLossUsd);
    const platformCutUsd = round1(
      clamp(distributable * (p.platformTakeRate / 100) * spec.takeMult, 4, 42)
    );
    const crossBorderTaxUsd = round1(
      clamp(
        distributable * (p.crossBorderTaxFriction / 100) * 0.44,
        1.5,
        20
      )
    );
    const foreignIpRentUsd = round1(
      clamp(
        (distributable - platformCutUsd) *
          ((100 - p.originalIpShare) / 100) *
          spec.ipRentWeight,
        1.5,
        32
      )
    );
    const localNetCaptureUsd = round1(
      clamp(
        100 -
          piracyLossUsd -
          platformCutUsd -
          crossBorderTaxUsd -
          foreignIpRentUsd,
        8.0,
        82.0
      )
    );
    return {
      subsectorId: spec.subsectorId,
      label: spec.label,
      examples: spec.examples,
      piracyLossUsd,
      platformCutUsd,
      crossBorderTaxUsd,
      foreignIpRentUsd,
      localNetCaptureUsd,
    };
  });

  const localIpValueCapturePct = round1(
    subsectors.reduce((sum, s) => sum + s.localNetCaptureUsd, 0) /
      subsectors.length
  );

  // Mid-Tier Creator Welfare Index (combating Rosen Superstar skewness)
  const midTierCreatorIdx = round1(
    clamp(
      14 +
        localIpValueCapturePct * 0.62 +
        p.royaltyTransparency * 0.24 +
        p.ipFinancingAccess * 0.16 +
        cumulativeInnovationIdx * 0.15 -
        p.platformTakeRate * 0.34 -
        p.crossBorderTaxFriction * 0.26,
      10,
      96
    )
  );

  // Landes-Posner combined welfare balancing ex-ante revenue protection vs cumulative innovation
  const netCreatorWelfareIdx = round1(
    clamp(
      cumulativeInnovationIdx * 0.48 +
        (100 - effectivePiracyPct) * 0.28 +
        p.originalIpShare * 0.16 +
        p.royaltyTransparency * 0.14 -
        (p.ipEnforcement > 74 ? (p.ipEnforcement - 74) * 0.55 : 0),
      15,
      96
    )
  );

  // Creative Services & IP Royalty Exports (USD Billion equivalent)
  const exportCore =
    p.talentSkillDensity * 0.16 +
    p.localizationExport * 0.2 +
    p.originalIpShare * 0.24 +
    p.ipFinancingAccess * 0.13 +
    p.aiRemixEfficiency * 0.1;
  const creativeExportBillionUsd = round2(
    clamp(
      3.8 +
        exportCore *
          (0.68 + localIpValueCapturePct / 95) *
          (1 - p.crossBorderTaxFriction / 155) *
          (cumulativeInnovationIdx / 68),
      3.2,
      88.0
    )
  );

  // 10-Year IP Cycle vs Subcontracting Baseline
  const timeline: CreativeTimelinePoint[] = [];
  for (let y = 1; y <= 10; y++) {
    const tNorm = (y - 1) / 9;
    // IP compounds nonlinearly via back-catalog royalties & cross-media licensing
    const ipCompound =
      1 +
      tNorm *
        (0.32 +
          (p.originalIpShare / 100) * 0.72 +
          (p.ipFinancingAccess / 100) * 0.28 +
          (p.localizationExport / 100) * 0.22);
    const yrExportIp = round2(
      clamp(creativeExportBillionUsd * 0.72 * ipCompound, 3.0, 125.0)
    );
    // Pure subcontracting grows linearly with headcount hours without catalog compounding
    const yrExportSub = round2(
      clamp(
        creativeExportBillionUsd *
          0.54 *
          (1 + tNorm * (0.24 + p.talentSkillDensity / 340)),
        2.5,
        60.0
      )
    );
    const yrMidTier = round1(
      clamp(
        midTierCreatorIdx +
          tNorm * ((p.originalIpShare - 30) * 0.14 + (p.royaltyTransparency - 45) * 0.1),
        10,
        96
      )
    );
    const yrCapture = round1(
      clamp(
        localIpValueCapturePct + tNorm * ((p.originalIpShare - 35) * 0.12),
        10,
        82
      )
    );

    timeline.push({
      year: y,
      label: `Thn ${y}`,
      exportWithIpUsd: yrExportIp,
      exportSubcontractUsd: yrExportSub,
      midTierCreatorIdx: yrMidTier,
      localCapturePct: yrCapture,
    });
  }

  let ecosystemStatus: CreativeEcosystemStatus;
  if (p.ipEnforcement >= 84 && cumulativeInnovationIdx < 54) {
    ecosystemStatus = "Regulasi Kaku Penekan Inovasi";
  } else if (
    creativeExportBillionUsd >= 34 &&
    localIpValueCapturePct >= 48 &&
    midTierCreatorIdx >= 60
  ) {
    ecosystemStatus = "Ekspor IP Berdaya Saing Global";
  } else if (localIpValueCapturePct >= 38 && midTierCreatorIdx >= 47) {
    ecosystemStatus = "Transisi Ekosistem IP Orisinal";
  } else {
    ecosystemStatus = "Jebakan Subkontrak & Kebocoran";
  }

  let policySummary: string;
  if (ecosystemStatus === "Ekspor IP Berdaya Saing Global") {
    policySummary =
      "Kepemilikan IP orisinal tinggi, pembiayaan HKI aktif, dan perlindungan hak cipta seimbang memungkinkan studio lokal mengekspor jasa kreatif serta mengantongi royalti jangka panjang.";
  } else if (ecosystemStatus === "Transisi Ekosistem IP Orisinal") {
    policySummary =
      "Talenta kreatif mulai merambah pasar ekspor, namun memperdalam akses kredit agunan HKI dan transparansi kolektif royalti masih dibutuhkan untuk mendongkrak kreator menengah.";
  } else if (ecosystemStatus === "Regulasi Kaku Penekan Inovasi") {
    policySummary =
      "Aturan hak cipta terlalu restriktif tanpa pengecualian inovasi kumulatif menekan studio indie dan eksperimentasi karya turunan meski tingkat pembajakan sangat rendah.";
  } else {
    policySummary =
      "Dominasi proyek subkontrak asing, pembajakan konten, serta potongan platform dan pajak lintas batas membuat sebagian besar nilai tambah ekonomi kreatif mengalir ke luar negeri.";
  }

  return {
    creativeExportBillionUsd,
    localIpValueCapturePct,
    midTierCreatorIdx,
    cumulativeInnovationIdx,
    effectivePiracyPct,
    netCreatorWelfareIdx,
    ecosystemStatus,
    subsectors,
    timeline,
    policySummary,
  };
}

export function buildIpTradeoffSweep(
  baseParams: CreativeIpParams
): IpTradeoffSweepPoint[] {
  const levels = [15, 25, 35, 45, 55, 65, 74, 84, 95];
  return levels.map((enf) => {
    const sim = runCreativeIpSimulation({
      ...baseParams,
      ipEnforcement: enf,
    });
    return {
      ipEnforcement: enf,
      netCreatorWelfareIdx: sim.netCreatorWelfareIdx,
      cumulativeInnovationIdx: sim.cumulativeInnovationIdx,
      effectivePiracyPct: sim.effectivePiracyPct,
    };
  });
}

export function buildOriginalIpExportSweep(
  baseParams: CreativeIpParams
): OriginalIpExportSweepPoint[] {
  const shares = [10, 20, 30, 40, 50, 60, 70, 80, 85];
  return shares.map((share) => {
    const sim = runCreativeIpSimulation({
      ...baseParams,
      originalIpShare: share,
    });
    return {
      originalIpShare: share,
      creativeExportBillionUsd: sim.creativeExportBillionUsd,
      localIpValueCapturePct: sim.localIpValueCapturePct,
    };
  });
}

export function buildTakeRateWelfareSweep(
  baseParams: CreativeIpParams
): TakeRateWelfareSweepPoint[] {
  const rates = [10, 15, 20, 25, 30, 35, 40, 45];
  return rates.map((rate) => {
    const highTax = runCreativeIpSimulation({
      ...baseParams,
      platformTakeRate: rate,
      crossBorderTaxFriction: 35,
    });
    const lowTax = runCreativeIpSimulation({
      ...baseParams,
      platformTakeRate: rate,
      crossBorderTaxFriction: 8,
    });
    return {
      platformTakeRate: rate,
      midTierHighTaxIdx: highTax.midTierCreatorIdx,
      midTierLowTaxIdx: lowTax.midTierCreatorIdx,
      localCaptureHighTaxPct: highTax.localIpValueCapturePct,
      localCaptureLowTaxPct: lowTax.localIpValueCapturePct,
    };
  });
}

export function loadSavedCreativeScenarios(): SavedCreativeScenario[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_CREATIVE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCreativeScenario(
  name: string,
  activeCase: CreativeCaseStudy,
  params: CreativeIpParams,
  result: CreativeIpResult
): SavedCreativeScenario[] {
  const existing = loadSavedCreativeScenarios();
  const nextItem: SavedCreativeScenario = {
    id: `creative_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name,
    caseId: activeCase.id,
    caseLabel: activeCase.shortLabel,
    params: { ...params },
    creativeExportBillionUsd: result.creativeExportBillionUsd,
    localIpValueCapturePct: result.localIpValueCapturePct,
    midTierCreatorIdx: result.midTierCreatorIdx,
    cumulativeInnovationIdx: result.cumulativeInnovationIdx,
    ecosystemStatus: result.ecosystemStatus,
    createdAt: new Date().toISOString(),
  };
  const updated = [nextItem, ...existing].slice(0, 6);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_CREATIVE_KEY, JSON.stringify(updated));
    } catch {
      // ignore storage quota errors
    }
  }
  return updated;
}

export function deleteCreativeScenario(id: string): SavedCreativeScenario[] {
  const next = loadSavedCreativeScenarios().filter((s) => s.id !== id);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_CREATIVE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }
  return next;
}

export function clearCreativeScenarios(): SavedCreativeScenario[] {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(STORAGE_CREATIVE_KEY);
    } catch {
      // ignore storage errors
    }
  }
  return [];
}
