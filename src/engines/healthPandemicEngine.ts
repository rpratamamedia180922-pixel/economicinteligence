export interface HealthPandemicParams {
  universalCoverageRate: number; // 40 - 99 % cakupan kepesertaan aktif JKN/UHC
  informalActiveCollection: number; // 25 - 95 % kolektibilitas iuran sektor informal (PBPU)
  pbiFiscalSubsidyPct: number; // 10 - 65 % porsi peserta subsidi APBN/APBD (PBI)
  preventivePrimaryShare: number; // 10 - 55 % pangsa belanja preventif & gatekeeping FKTP
  copaymentShare: number; // 0 - 35 % urun biaya pasien non-PBI (cost-sharing)
  providerProspectiveShare: number; // 20 - 95 % porsi pembayaran prospektif kapitasi/INA-CBGs
  hospitalBedCapacityIdx: number; // 25 - 95 poin kapasitas RS, dokter & standar KRIS
  pandemicShockSeverity: number; // 0 - 80 poin intensitas guncangan pandemi / wabah
  medicalInflationRate: number; // 2.0 - 14.0 %/thn inflasi biaya medis & farmasi
  digitalClaimAudit: number; // 15 - 95 poin otomasi verifikasi klaim & anti-fraud
}

export type HealthSystemStatus =
  | "JKN Berkelanjutan & Proteksi Semesta"
  | "Keseimbangan Aktuarial Terjaga"
  | "Tekanan Pandemi & Defisit Klaim"
  | "Spiral Seleksi Merugikan & Defisit";

export interface RiskSegmentBreakdown {
  segmentId: "pbi" | "ppu_formal" | "pbpu_informal" | "elderly_catastrophic";
  label: string;
  description: string;
  contributionIdx: number;
  claimCostIdx: number;
  segmentClaimRatioPct: number;
  riskNote: string;
}

export interface HealthTimelinePoint {
  year: number;
  label: string;
  claimRatioPct: number;
  curativeOnlyClaimRatioPct: number;
  reserveMonths: number;
  healthyProductivityIdx: number;
  curativeOnlyProductivityIdx: number;
}

export interface HealthPandemicResult {
  claimRatioPct: number;
  djsNetBalanceTrillionIdr: number;
  catastrophicOopPct: number;
  healthyProductivityIdx: number;
  adverseSelectionDragPct: number;
  excessUtilizationPct: number;
  catastrophicCaseBurdenIdx: number;
  reserveMonths: number;
  healthSystemStatus: HealthSystemStatus;
  segments: RiskSegmentBreakdown[];
  timeline: HealthTimelinePoint[];
  policySummary: string;
}

export interface HealthCaseStudy {
  id: string;
  shortLabel: string;
  episode: string;
  categoryTag: string;
  period: string;
  contextSummary: string;
  structuralLesson: string;
  defaultParams: HealthPandemicParams;
}

export interface HealthPreset {
  id: string;
  label: string;
  description: string;
  params: HealthPandemicParams;
}

export interface SavedHealthScenario {
  id: string;
  name: string;
  caseId: string;
  caseLabel: string;
  params: HealthPandemicParams;
  claimRatioPct: number;
  djsNetBalanceTrillionIdr: number;
  catastrophicOopPct: number;
  healthyProductivityIdx: number;
  healthSystemStatus: HealthSystemStatus;
  createdAt: string;
}

export interface CollectionSpiralSweepPoint {
  informalActiveCollection: number;
  claimRatioPct: number;
  djsNetBalanceTrillionIdr: number;
  adverseSelectionDragPct: number;
}

export interface PreventiveBurdenSweepPoint {
  preventivePrimaryShare: number;
  catastrophicCaseBurdenIdx: number;
  healthyProductivityIdx: number;
  claimRatioPct: number;
}

export interface CopaymentTradeoffSweepPoint {
  copaymentShare: number;
  excessUtilizationPct: number;
  catastrophicOopPct: number;
  claimRatioPct: number;
}

const STORAGE_HEALTH_KEY = "ei_health_pandemic_scenarios_v1";

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export const DEFAULT_HEALTH_PARAMS: HealthPandemicParams = {
  universalCoverageRate: 84,
  informalActiveCollection: 58,
  pbiFiscalSubsidyPct: 44,
  preventivePrimaryShare: 24,
  copaymentShare: 5,
  providerProspectiveShare: 74,
  hospitalBedCapacityIdx: 56,
  pandemicShockSeverity: 10,
  medicalInflationRate: 6.5,
  digitalClaimAudit: 64,
};

export const HEALTH_PRESETS: HealthPreset[] = [
  {
    id: "jkn_preventive_balanced",
    label: "JKN Berimbang & Preventif FKTP",
    description:
      "Penguatan layanan primer FKTP, pembayaran prospektif INA-CBGs, dan kepesertaan aktif >90% menjaga surplus DJS.",
    params: {
      universalCoverageRate: 94,
      informalActiveCollection: 82,
      pbiFiscalSubsidyPct: 46,
      preventivePrimaryShare: 40,
      copaymentShare: 6,
      providerProspectiveShare: 86,
      hospitalBedCapacityIdx: 74,
      pandemicShockSeverity: 8,
      medicalInflationRate: 4.5,
      digitalClaimAudit: 84,
    },
  },
  {
    id: "pbpu_adverse_selection",
    label: "Seleksi Merugikan PBPU & Defisit",
    description:
      "Kolektibilitas iuran mandiri rendah (32%), peserta sehat menunggak sementara klaim penyakit kronis melonjak.",
    params: {
      universalCoverageRate: 64,
      informalActiveCollection: 32,
      pbiFiscalSubsidyPct: 35,
      preventivePrimaryShare: 15,
      copaymentShare: 2,
      providerProspectiveShare: 48,
      hospitalBedCapacityIdx: 50,
      pandemicShockSeverity: 14,
      medicalInflationRate: 8.5,
      digitalClaimAudit: 38,
    },
  },
  {
    id: "capitation_ai_audit",
    label: "Reformasi Kapitasi & Audit Digital",
    description:
      "Otomasi klaim anti-fraud 90 poin dan kapitasi berbasis kinerja mengendalikan biaya tanpa membebani urun biaya pasien.",
    params: {
      universalCoverageRate: 91,
      informalActiveCollection: 74,
      pbiFiscalSubsidyPct: 45,
      preventivePrimaryShare: 36,
      copaymentShare: 4,
      providerProspectiveShare: 90,
      hospitalBedCapacityIdx: 72,
      pandemicShockSeverity: 10,
      medicalInflationRate: 5.0,
      digitalClaimAudit: 90,
    },
  },
  {
    id: "pandemic_medical_surge",
    label: "Gelombang Pandemi & Inflasi Medis",
    description:
      "Lonjakan wabah 68 poin bersamaan dengan inflasi alat kesehatan 11.5% menguras cadangan dana jaminan sosial.",
    params: {
      universalCoverageRate: 86,
      informalActiveCollection: 52,
      pbiFiscalSubsidyPct: 48,
      preventivePrimaryShare: 22,
      copaymentShare: 8,
      providerProspectiveShare: 70,
      hospitalBedCapacityIdx: 54,
      pandemicShockSeverity: 68,
      medicalInflationRate: 11.5,
      digitalClaimAudit: 62,
    },
  },
];

export const HEALTH_CASE_STUDIES: HealthCaseStudy[] = [
  {
    id: "idn_jkn_kris",
    shortLabel: "RI JKN & KRIS",
    episode: "Indonesia — JKN-BPJS Kesehatan & Transisi Kelas Standar (KRIS)",
    categoryTag: "Studi Kasus Indonesia",
    period: "2014–2025",
    contextSummary:
      "Mencakup >95% populasi secara administratif dengan ~44% ditopang PBI APBN/APBD, namun tantangan kolektibilitas peserta mandiri aktif (PBPU) dan beban penyakit katastropik tetap besar.",
    structuralLesson:
      "Pembayaran prospektif INA-CBGs dan penguatan skrining primer FKTP menekan eskalasi klaim tersier tanpa menaikkan urun biaya kelompok rentan.",
    defaultParams: { ...DEFAULT_HEALTH_PARAMS },
  },
  {
    id: "idn_pandemic_pbpu",
    shortLabel: "RI Stres Pandemi",
    episode: "Indonesia — Uji Stres Pandemi & Tunggakan Sektor Informal",
    categoryTag: "Studi Kasus Indonesia",
    period: "2020–2022",
    contextSummary:
      "Kejatuhan pendapatan sektor informal menurunkan keaktifan iuran PBPU tepat saat kebutuhan layanan kesehatan dan risiko guncangan wabah melonjak.",
    structuralLesson:
      "Cadangan likuiditas DJS minimal 3 bulan klaim dan fleksibilitas kontribusi fiskal PBI menjadi penyangga vital saat siklus resesi pandemi.",
    defaultParams: {
      universalCoverageRate: 76,
      informalActiveCollection: 38,
      pbiFiscalSubsidyPct: 46,
      preventivePrimaryShare: 18,
      copaymentShare: 4,
      providerProspectiveShare: 68,
      hospitalBedCapacityIdx: 52,
      pandemicShockSeverity: 56,
      medicalInflationRate: 9.0,
      digitalClaimAudit: 58,
    },
  },
  {
    id: "tha_ucs_30baht",
    shortLabel: "Thailand 30-Baht",
    episode: "Thailand — Universal Coverage Scheme (Pendanaan Pajak Umum)",
    categoryTag: "Benchmark Global",
    period: "2002–2025",
    contextSummary:
      "Membiayai kelompok informal sepenuhnya dari pajak umum dan memperkuat puskesmas primer sebagai gatekeeper sehingga mengurangi seleksi merugikan nyaris ke nol.",
    structuralLesson:
      "Memindahkan sektor informal ke skema berbasis pajak umum menghilangkan celah menunggak iuran dan memangkas pengeluaran katastropik rumah tangga.",
    defaultParams: {
      universalCoverageRate: 98,
      informalActiveCollection: 88,
      pbiFiscalSubsidyPct: 62,
      preventivePrimaryShare: 42,
      copaymentShare: 2,
      providerProspectiveShare: 88,
      hospitalBedCapacityIdx: 76,
      pandemicShockSeverity: 10,
      medicalInflationRate: 4.5,
      digitalClaimAudit: 80,
    },
  },
  {
    id: "jpn_shi_aging",
    shortLabel: "Jepang SHI & Lansia",
    episode: "Jepang — Asuransi Kesehatan Sosial & Tekanan Populasi Menua",
    categoryTag: "Benchmark Global",
    period: "2010–2025",
    contextSummary:
      "Cakupan semesta dengan tabel tarif medis seragam nasional dan urun biaya moderat 10–30%, namun rasio lansia tinggi memaksa pengendalian harga obat dan preventif ketat.",
    structuralLesson:
      "Penetapan jadwal tarif nasional tunggal mengendalikan inflasi medis, sementara skrining preventif rutin menjaga produktivitas pekerja lanjut usia.",
    defaultParams: {
      universalCoverageRate: 99,
      informalActiveCollection: 92,
      pbiFiscalSubsidyPct: 38,
      preventivePrimaryShare: 44,
      copaymentShare: 20,
      providerProspectiveShare: 76,
      hospitalBedCapacityIdx: 92,
      pandemicShockSeverity: 10,
      medicalInflationRate: 3.2,
      digitalClaimAudit: 88,
    },
  },
  {
    id: "deu_gkv_bismarck",
    shortLabel: "Jerman Bismarck GKV",
    episode: "Jerman — Sistem Dana Sakit Sosial (GKV) & Kompetisi Mutu",
    categoryTag: "Benchmark Global",
    period: "2012–2025",
    contextSummary:
      "Kombinasi mandat asuransi wajib, subsidi pajak untuk kelompok rentan, kapasitas tempat tidur RS tinggi, dan urun biaya sangat kecil menjaga perlindungan finansial merata.",
    structuralLesson:
      "Mandat kepesertaan penuh disertai mekanisme penyesuaian risiko antardana sakit mencegah praktik cream-skimming pasien sehat oleh penyelenggara.",
    defaultParams: {
      universalCoverageRate: 98,
      informalActiveCollection: 90,
      pbiFiscalSubsidyPct: 30,
      preventivePrimaryShare: 36,
      copaymentShare: 8,
      providerProspectiveShare: 82,
      hospitalBedCapacityIdx: 90,
      pandemicShockSeverity: 12,
      medicalInflationRate: 4.8,
      digitalClaimAudit: 84,
    },
  },
  {
    id: "usa_fragmented_aca",
    shortLabel: "AS Terfragmentasi",
    episode: "Amerika Serikat — Asuransi Swasta Terfragmentasi & Fee-for-Service",
    categoryTag: "Benchmark Global",
    period: "2014–2025",
    contextSummary:
      "Tingginya pangsa fee-for-service, biaya administrasi klaim majemuk, urun biaya (deductible) besar, dan celah peserta tidak terlindungi menaikkan belanja medis % PDB.",
    structuralLesson:
      "Fragmentasi pembayar dan pembayaran berbasis volume layanan (fee-for-service) mengerek inflasi medis serta menyisakan risiko bangkrut medis bagi kelas pekerja.",
    defaultParams: {
      universalCoverageRate: 78,
      informalActiveCollection: 62,
      pbiFiscalSubsidyPct: 24,
      preventivePrimaryShare: 16,
      copaymentShare: 30,
      providerProspectiveShare: 32,
      hospitalBedCapacityIdx: 78,
      pandemicShockSeverity: 14,
      medicalInflationRate: 9.8,
      digitalClaimAudit: 52,
    },
  },
];

export function runHealthPandemicSimulation(
  rawParams: HealthPandemicParams
): HealthPandemicResult {
  const p: HealthPandemicParams = {
    universalCoverageRate: clamp(rawParams.universalCoverageRate, 40, 99),
    informalActiveCollection: clamp(rawParams.informalActiveCollection, 25, 95),
    pbiFiscalSubsidyPct: clamp(rawParams.pbiFiscalSubsidyPct, 10, 65),
    preventivePrimaryShare: clamp(rawParams.preventivePrimaryShare, 10, 55),
    copaymentShare: clamp(rawParams.copaymentShare, 0, 35),
    providerProspectiveShare: clamp(rawParams.providerProspectiveShare, 20, 95),
    hospitalBedCapacityIdx: clamp(rawParams.hospitalBedCapacityIdx, 25, 95),
    pandemicShockSeverity: clamp(rawParams.pandemicShockSeverity, 0, 80),
    medicalInflationRate: clamp(rawParams.medicalInflationRate, 2, 14),
    digitalClaimAudit: clamp(rawParams.digitalClaimAudit, 15, 95),
  };

  // 1. Akerlof Adverse Selection Drag
  const adverseSelectionDragPct = round1(
    clamp(
      (100 - p.informalActiveCollection) * 0.24 +
        (100 - p.universalCoverageRate) * 0.34,
      1.2,
      36.0
    )
  );

  // 2. Kenneth Arrow Moral Hazard vs Catastrophic OOP Trade-Off
  const excessUtilizationPct = round1(
    clamp(
      23.5 -
        p.copaymentShare * 0.42 -
        p.providerProspectiveShare * 0.14 -
        p.preventivePrimaryShare * 0.11 -
        p.digitalClaimAudit * 0.075,
      1.4,
      24.5
    )
  );

  const catastrophicOopPct = round1(
    clamp(
      (100 - p.universalCoverageRate) * 0.32 +
        p.copaymentShare * 0.38 * (1 - p.pbiFiscalSubsidyPct / 155) +
        p.pandemicShockSeverity * 0.075 -
        p.hospitalBedCapacityIdx * 0.055,
      1.2,
      34.0
    )
  );

  // 3. Actuarial Claim Ratio & DJS Liquidity
  const totalPremiumPool =
    96 +
    p.universalCoverageRate * 0.54 +
    p.informalActiveCollection * 0.35 +
    p.pbiFiscalSubsidyPct * 0.42;

  const costMultiplier =
    1 +
    adverseSelectionDragPct / 108 +
    excessUtilizationPct / 135 +
    (p.medicalInflationRate - 4.0) * 0.017 +
    p.pandemicShockSeverity * 0.0045 -
    (p.preventivePrimaryShare - 20) * 0.0046 -
    p.digitalClaimAudit * 0.0014 -
    p.providerProspectiveShare * 0.0011;

  const claimRatioPct = round1(
    clamp(91.5 * costMultiplier * (1 - p.copaymentShare * 0.0028), 66, 148)
  );

  const djsNetBalanceTrillionIdr = round1(
    clamp(totalPremiumPool * (1 - claimRatioPct / 100), -78, 52)
  );

  const reserveMonths = round1(
    clamp(
      3.8 + djsNetBalanceTrillionIdr * 0.135 - p.pandemicShockSeverity * 0.026,
      0.2,
      9.6
    )
  );

  // 4. Grossman Health Capital & Catastrophic Disease Burden
  const catastrophicCaseBurdenIdx = round1(
    clamp(
      68 -
        p.preventivePrimaryShare * 0.68 -
        p.hospitalBedCapacityIdx * 0.14 +
        p.pandemicShockSeverity * 0.32 +
        p.medicalInflationRate * 1.15,
      16,
      95
    )
  );

  const healthyProductivityIdx = round1(
    clamp(
      53 +
        p.preventivePrimaryShare * 0.42 +
        p.universalCoverageRate * 0.19 +
        p.hospitalBedCapacityIdx * 0.16 -
        p.pandemicShockSeverity * 0.25 -
        catastrophicOopPct * 0.34,
      34,
      98
    )
  );

  // 5. 4 Participant Risk Segments (Normalized per-member contribution vs claim index)
  const rawSegments: RiskSegmentBreakdown[] = [
    {
      segmentId: "pbi",
      label: "PBI (Subsidi APBN/APBD)",
      description: "Peserta miskin/rentan dengan iuran ditanggung anggaran negara",
      contributionIdx: round1(92 + p.pbiFiscalSubsidyPct * 0.28),
      claimCostIdx: round1(
        clamp(84 + p.pandemicShockSeverity * 0.26 - p.preventivePrimaryShare * 0.25, 65, 130)
      ),
      segmentClaimRatioPct: 0,
      riskNote: "Menjangkarkan pool risiko agar tetap stabil",
    },
    {
      segmentId: "ppu_formal",
      label: "Pekerja Formal (PPU)",
      description: "Pekerja sektor formal dengan pemotongan gaji otomatis",
      contributionIdx: round1(118 + p.universalCoverageRate * 0.12),
      claimCostIdx: round1(
        clamp(80 + excessUtilizationPct * 0.45 + p.pandemicShockSeverity * 0.22, 65, 125)
      ),
      segmentClaimRatioPct: 0,
      riskNote: "Penyumbang subsidi silang sehat bagi skema nasional",
    },
    {
      segmentId: "pbpu_informal",
      label: "Mandiri / Informal (PBPU)",
      description: "Peserta mendaftar mandiri; rentan menunggak saat sehat",
      contributionIdx: round1(58 + p.informalActiveCollection * 0.48),
      claimCostIdx: round1(
        clamp(
          112 +
            adverseSelectionDragPct * 1.15 +
            p.pandemicShockSeverity * 0.28 -
            p.digitalClaimAudit * 0.14,
          82,
          195
        )
      ),
      segmentClaimRatioPct: 0,
      riskNote: "Titik utama risiko seleksi merugikan Akerlof",
    },
    {
      segmentId: "elderly_catastrophic",
      label: "Lansia & Penyakit Katastropik",
      description: "Jantung, gagal ginjal, kanker & perawatan intensif",
      contributionIdx: round1(96 + p.providerProspectiveShare * 0.1),
      claimCostIdx: round1(
        clamp(
          118 +
            catastrophicCaseBurdenIdx * 0.48 +
            p.medicalInflationRate * 1.8 -
            p.preventivePrimaryShare * 0.35,
          88,
          210
        )
      ),
      segmentClaimRatioPct: 0,
      riskNote: "Ditekan oleh skrining dini FKTP & INA-CBGs",
    },
  ];
  const segments: RiskSegmentBreakdown[] = rawSegments.map((seg) => ({
    ...seg,
    segmentClaimRatioPct: round1(
      (seg.claimCostIdx / Math.max(40, seg.contributionIdx)) * 100
    ),
  }));

  // 6. 12-Year Dynamic Trajectory (Active Reform vs Curative-Only Baseline)
  const timeline: HealthTimelinePoint[] = [];
  for (let y = 1; y <= 12; y++) {
    const tNorm = (y - 1) / 11;
    // Prevention lowers chronic claims smoothly over years 3-12
    const prevDividend =
      tNorm * ((p.preventivePrimaryShare - 20) * 0.36 + (p.digitalClaimAudit - 50) * 0.08);
    const shockFade = p.pandemicShockSeverity * 0.18 * Math.exp(-(y - 1) * 0.45);
    const yrClaim = round1(
      clamp(claimRatioPct - prevDividend + shockFade * 0.35, 65, 148)
    );
    const yrReserve = round1(
      clamp(
        reserveMonths + tNorm * ((100 - yrClaim) * 0.12),
        0.2,
        10.5
      )
    );
    const yrProd = round1(
      clamp(
        healthyProductivityIdx +
          tNorm * ((p.preventivePrimaryShare - 18) * 0.24 + 2.5) -
          shockFade * 0.2,
        34,
        99
      )
    );

    const cfClaim = round1(
      clamp(
        claimRatioPct + 4.5 + tNorm * (p.medicalInflationRate * 0.72 + 2.2),
        74,
        155
      )
    );
    const cfProd = round1(
      clamp(healthyProductivityIdx - 3.5 - tNorm * 4.2, 30, 92)
    );

    timeline.push({
      year: y,
      label: `Thn ${y}`,
      claimRatioPct: yrClaim,
      curativeOnlyClaimRatioPct: cfClaim,
      reserveMonths: yrReserve,
      healthyProductivityIdx: yrProd,
      curativeOnlyProductivityIdx: cfProd,
    });
  }

  let healthSystemStatus: HealthSystemStatus;
  if (
    claimRatioPct <= 97.5 &&
    catastrophicOopPct <= 8.5 &&
    healthyProductivityIdx >= 74
  ) {
    healthSystemStatus = "JKN Berkelanjutan & Proteksi Semesta";
  } else if (claimRatioPct <= 103.0 && reserveMonths >= 2.1) {
    healthSystemStatus = "Keseimbangan Aktuarial Terjaga";
  } else if (
    p.pandemicShockSeverity >= 40 ||
    (p.pandemicShockSeverity >= 24 && reserveMonths < 1.5)
  ) {
    healthSystemStatus = "Tekanan Pandemi & Defisit Klaim";
  } else {
    healthSystemStatus = "Spiral Seleksi Merugikan & Defisit";
  }

  let policySummary: string;
  if (healthSystemStatus === "JKN Berkelanjutan & Proteksi Semesta") {
    policySummary =
      "Belanja preventif layanan primer (FKTP), pembayaran prospektif INA-CBGs, serta kepesertaan aktif tinggi menjaga surplus dana jaminan sekaligus menekan biaya tunai pasien.";
  } else if (healthSystemStatus === "Keseimbangan Aktuarial Terjaga") {
    policySummary =
      "Rasio klaim berada di zona kendali wajar, namun memperluas kolektibilitas peserta mandiri aktif dan audit digital masih diperlukan untuk mempertebal cadangan pandemi.";
  } else if (healthSystemStatus === "Tekanan Pandemi & Defisit Klaim") {
    policySummary =
      "Lonjakan utilisasi rawat inap akibat wabah dan inflasi medis menggerus cadangan likuiditas di bawah batas aman sehingga memerlukan suntikan fiskal PBI atau penyesuaian kapasitas.";
  } else {
    policySummary =
      "Rendahnya kolektibilitas peserta informal memicu seleksi merugikan Akerlof di mana peserta berisiko tinggi mendominasi klaim, mendorong rasio klaim di atas 105%.";
  }

  return {
    claimRatioPct,
    djsNetBalanceTrillionIdr,
    catastrophicOopPct,
    healthyProductivityIdx,
    adverseSelectionDragPct,
    excessUtilizationPct,
    catastrophicCaseBurdenIdx,
    reserveMonths,
    healthSystemStatus,
    segments,
    timeline,
    policySummary,
  };
}

export function buildCollectionSpiralSweep(
  baseParams: HealthPandemicParams
): CollectionSpiralSweepPoint[] {
  const levels = [25, 35, 45, 55, 65, 75, 85, 95];
  return levels.map((col) => {
    const sim = runHealthPandemicSimulation({
      ...baseParams,
      informalActiveCollection: col,
    });
    return {
      informalActiveCollection: col,
      claimRatioPct: sim.claimRatioPct,
      djsNetBalanceTrillionIdr: sim.djsNetBalanceTrillionIdr,
      adverseSelectionDragPct: sim.adverseSelectionDragPct,
    };
  });
}

export function buildPreventiveBurdenSweep(
  baseParams: HealthPandemicParams
): PreventiveBurdenSweepPoint[] {
  const shares = [10, 16, 22, 28, 34, 40, 48, 55];
  return shares.map((share) => {
    const sim = runHealthPandemicSimulation({
      ...baseParams,
      preventivePrimaryShare: share,
    });
    return {
      preventivePrimaryShare: share,
      catastrophicCaseBurdenIdx: sim.catastrophicCaseBurdenIdx,
      healthyProductivityIdx: sim.healthyProductivityIdx,
      claimRatioPct: sim.claimRatioPct,
    };
  });
}

export function buildCopaymentTradeoffSweep(
  baseParams: HealthPandemicParams
): CopaymentTradeoffSweepPoint[] {
  const copays = [0, 5, 10, 15, 20, 25, 30, 35];
  return copays.map((cp) => {
    const sim = runHealthPandemicSimulation({
      ...baseParams,
      copaymentShare: cp,
    });
    return {
      copaymentShare: cp,
      excessUtilizationPct: sim.excessUtilizationPct,
      catastrophicOopPct: sim.catastrophicOopPct,
      claimRatioPct: sim.claimRatioPct,
    };
  });
}

export function loadSavedHealthScenarios(): SavedHealthScenario[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_HEALTH_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveHealthScenario(
  name: string,
  activeCase: HealthCaseStudy,
  params: HealthPandemicParams,
  result: HealthPandemicResult
): SavedHealthScenario[] {
  const existing = loadSavedHealthScenarios();
  const nextItem: SavedHealthScenario = {
    id: `health_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name,
    caseId: activeCase.id,
    caseLabel: activeCase.shortLabel,
    params: { ...params },
    claimRatioPct: result.claimRatioPct,
    djsNetBalanceTrillionIdr: result.djsNetBalanceTrillionIdr,
    catastrophicOopPct: result.catastrophicOopPct,
    healthyProductivityIdx: result.healthyProductivityIdx,
    healthSystemStatus: result.healthSystemStatus,
    createdAt: new Date().toISOString(),
  };
  const updated = [nextItem, ...existing].slice(0, 6);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_HEALTH_KEY, JSON.stringify(updated));
    } catch {
      // ignore storage quota errors
    }
  }
  return updated;
}

export function deleteHealthScenario(id: string): SavedHealthScenario[] {
  const next = loadSavedHealthScenarios().filter((s) => s.id !== id);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_HEALTH_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }
  return next;
}

export function clearHealthScenarios(): SavedHealthScenario[] {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(STORAGE_HEALTH_KEY);
    } catch {
      // ignore storage errors
    }
  }
  return [];
}
