export interface DisasterClimateParams {
  hazardIntensityIdx: number; // 10 - 95 poin intensitas bahaya alam & anomali iklim
  mitigationAdaptationInvest: number; // 0.2 - 4.0 % PDB investasi mitigasi & adaptasi pra-bencana
  buildingCodeResilience: number; // 15 - 95 poin ketahanan tata ruang, kode bangunan & mangrove
  earlyWarningCoverage: number; // 20 - 98 % cakupan peringatan dini & kesiapsiagaan lokal
  parametricInsuranceShare: number; // 0 - 85 % porsi asuransi parametrik & obligasi bencana (CAT Bond)
  emergencyReserveBufferPct: number; // 0.2 - 3.5 % PDB cadangan dana siap pakai (Pooling Fund / PFB)
  buildBackBetterStrength: number; // 10 - 95 poin kualitas rekonstruksi tahan iklim (Build Back Better)
  aidSamaritanHazardIdx: number; // 10 - 90 poin ketergantungan bantuan darurat ad-hoc
  payoutDisbursementLagDays: number; // 5 - 180 hari jeda pencairan dana pemulihan & klaim
  fiscalDebtHeadroomIdx: number; // 20 - 95 poin ruang fiskal APBN/APBD & akses contingent credit
}

export type DisasterSystemStatus =
  | "Ketahanan Iklim & Parametrik Optimal"
  | "Rekonstruksi Terkendali & Adaptasi Tumbuh"
  | "Jebakan Bantuan Ad-Hoc & Defisit Fiskal"
  | "Krisis Likuiditas & Jurang Asuransi";

export interface DisasterExposureSegment {
  segmentId: "coastal_urban" | "seismic_ring" | "agri_rural" | "msme_supply";
  label: string;
  description: string;
  directLossPctGdp: number;
  insuranceCoveragePct: number;
  povertyRiskIdx: number;
  structuralNote: string;
}

export interface DisasterTimelinePoint {
  year: number;
  label: string;
  capitalOutputIdx: number;
  reactiveNoMitigationIdx: number;
  fiscalDeficitPctGdp: number;
  reactiveDeficitPctGdp: number;
  cumulativeAdaptationGainPct: number;
}

export interface DisasterClimateResult {
  expectedAnnualLossPctGdp: number;
  indirectOutputLossPctGdp: number;
  totalEconomicLossPctGdp: number;
  recoveryMonths: number;
  insuranceCoveragePct: number;
  insuranceProtectionGapPct: number;
  fiscalDeficitShockPctGdp: number;
  adaptationBcrRatio: number;
  povertyTrapRiskPct: number;
  disasterSystemStatus: DisasterSystemStatus;
  segments: DisasterExposureSegment[];
  timeline: DisasterTimelinePoint[];
  policySummary: string;
}

export interface DisasterCaseStudy {
  id: string;
  shortLabel: string;
  episode: string;
  categoryTag: string;
  period: string;
  contextSummary: string;
  structuralLesson: string;
  defaultParams: DisasterClimateParams;
}

export interface DisasterPreset {
  id: string;
  label: string;
  description: string;
  params: DisasterClimateParams;
}

export interface SavedDisasterScenario {
  id: string;
  name: string;
  caseId: string;
  caseLabel: string;
  params: DisasterClimateParams;
  totalEconomicLossPctGdp: number;
  recoveryMonths: number;
  insuranceCoveragePct: number;
  fiscalDeficitShockPctGdp: number;
  disasterSystemStatus: DisasterSystemStatus;
  createdAt: string;
}

export interface MitigationBcrSweepPoint {
  mitigationAdaptationInvest: number;
  expectedAnnualLossPctGdp: number;
  totalEconomicLossPctGdp: number;
  adaptationBcrRatio: number;
}

export interface PayoutLagSweepPoint {
  payoutDisbursementLagDays: number;
  indirectOutputLossPctGdp: number;
  recoveryMonths: number;
  povertyTrapRiskPct: number;
}

export interface ParametricSamaritanSweepPoint {
  parametricInsuranceShare: number;
  deficitHighSamaritanPct: number;
  deficitLowSamaritanPct: number;
  recoveryHighSamaritanMo: number;
  recoveryLowSamaritanMo: number;
}

const STORAGE_DISASTER_KEY = "ei_disaster_climate_scenarios_v1";

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export const DEFAULT_DISASTER_PARAMS: DisasterClimateParams = {
  hazardIntensityIdx: 58,
  mitigationAdaptationInvest: 1.1,
  buildingCodeResilience: 48,
  earlyWarningCoverage: 64,
  parametricInsuranceShare: 24,
  emergencyReserveBufferPct: 0.9,
  buildBackBetterStrength: 54,
  aidSamaritanHazardIdx: 52,
  payoutDisbursementLagDays: 68,
  fiscalDebtHeadroomIdx: 62,
};

export const DISASTER_PRESETS: DisasterPreset[] = [
  {
    id: "resilient_parametric_optimal",
    label: "Ketahanan Iklim & Parametrik Optimal",
    description:
      "Mitigasi 2.8% PDB, kode bangunan 84 poin, asuransi parametrik 72%, dan pencairan kilat 14 hari memangkas kerugian dan defisit fiskal.",
    params: {
      hazardIntensityIdx: 54,
      mitigationAdaptationInvest: 2.8,
      buildingCodeResilience: 84,
      earlyWarningCoverage: 92,
      parametricInsuranceShare: 72,
      emergencyReserveBufferPct: 2.4,
      buildBackBetterStrength: 86,
      aidSamaritanHazardIdx: 18,
      payoutDisbursementLagDays: 14,
      fiscalDebtHeadroomIdx: 82,
    },
  },
  {
    id: "mega_disaster_uninsured",
    label: "Bencana Besar Tanpa Asuransi",
    description:
      "Intensitas bencana 86 poin, proteksi parametrik hanya 6%, dan jeda pencairan 150 hari memicu krisis likuiditas dan lonjakan kemiskinan baru.",
    params: {
      hazardIntensityIdx: 86,
      mitigationAdaptationInvest: 0.4,
      buildingCodeResilience: 26,
      earlyWarningCoverage: 36,
      parametricInsuranceShare: 6,
      emergencyReserveBufferPct: 0.4,
      buildBackBetterStrength: 28,
      aidSamaritanHazardIdx: 44,
      payoutDisbursementLagDays: 150,
      fiscalDebtHeadroomIdx: 38,
    },
  },
  {
    id: "build_back_better_rebound",
    label: "Rekonstruksi Build Back Better",
    description:
      "Porsi parametrik moderat 42% dipadukan kualitas rekonstruksi tahan iklim 82 poin mempercepat rebound produktivitas pasca-bencana.",
    params: {
      hazardIntensityIdx: 62,
      mitigationAdaptationInvest: 1.9,
      buildingCodeResilience: 66,
      earlyWarningCoverage: 80,
      parametricInsuranceShare: 42,
      emergencyReserveBufferPct: 1.6,
      buildBackBetterStrength: 82,
      aidSamaritanHazardIdx: 34,
      payoutDisbursementLagDays: 38,
      fiscalDebtHeadroomIdx: 68,
    },
  },
  {
    id: "adhoc_samaritan_trap",
    label: "Jebakan Bantuan Ad-Hoc & Defisit",
    description:
      "Ketergantungan tinggi pada bantuan darurat ad-hoc (84 poin) mendesak keluar asuransi swasta dan menguras APBN setiap siklus bencana.",
    params: {
      hazardIntensityIdx: 64,
      mitigationAdaptationInvest: 0.6,
      buildingCodeResilience: 38,
      earlyWarningCoverage: 50,
      parametricInsuranceShare: 18,
      emergencyReserveBufferPct: 0.6,
      buildBackBetterStrength: 34,
      aidSamaritanHazardIdx: 84,
      payoutDisbursementLagDays: 118,
      fiscalDebtHeadroomIdx: 44,
    },
  },
];

export const DISASTER_CASE_STUDIES: DisasterCaseStudy[] = [
  {
    id: "idn_pfb_archipelago",
    shortLabel: "RI Pooling Fund Bencana",
    episode: "Indonesia — Pooling Fund Bencana (PFB) & Risiko Kepulauan",
    categoryTag: "Studi Kasus Indonesia",
    period: "2018–2025",
    contextSummary:
      "Sebagai negara kepulauan di Cincin Api Pasifik, Indonesia memadukan cadangan APBN/PFB, asuransi barang milik negara (ABMN), dan peringatan dini BNPB untuk meredam gempa, banjir, dan erupsi.",
    structuralLesson:
      "Memperluas porsi asuransi parametrik regional dan mempercepat penyaluran dana siap pakai memangkas kerugian output tidak langsung pada UMKM dan rumah tangga pesisir.",
    defaultParams: { ...DEFAULT_DISASTER_PARAMS },
  },
  {
    id: "idn_aceh_palu_bbb",
    shortLabel: "RI Rekonstruksi Aceh & Palu",
    episode: "Indonesia — Pelajaran Rekonstruksi Aceh & Palu (Build Back Better)",
    categoryTag: "Studi Kasus Indonesia",
    period: "2004–2022",
    contextSummary:
      "Bencana tsunami dan likuifaksi memicu kerusakan modal fisik ekstrem sehingga membutuhkan relokasi tata ruang, standar bangunan tahan gempa, dan dukungan kredit kontinjensi lintas tahun.",
    structuralLesson:
      "Rekonstruksi yang hanya mengganti bangunan lama tanpa standar Build Back Better melanggengkan risiko kerugian berulang pada siklus bahaya berikutnya.",
    defaultParams: {
      hazardIntensityIdx: 76,
      mitigationAdaptationInvest: 1.5,
      buildingCodeResilience: 62,
      earlyWarningCoverage: 78,
      parametricInsuranceShare: 30,
      emergencyReserveBufferPct: 1.3,
      buildBackBetterStrength: 80,
      aidSamaritanHazardIdx: 48,
      payoutDisbursementLagDays: 74,
      fiscalDebtHeadroomIdx: 58,
    },
  },
  {
    id: "jpn_bousai_jer",
    shortLabel: "Jepang Bousai & JER",
    episode: "Jepang — Infrastruktur Tahan Gempa, Kode Bangunan & Asuransi JER",
    categoryTag: "Benchmark Global",
    period: "1995–2025",
    contextSummary:
      "Disiplin standar seismik bangunan, tanggul tsunami, sistem peringatan dini instan, serta reasuransi gempa pemerintah-swasta (JER) menekan kematian dan gangguan ekonomi secara drastis.",
    structuralLesson:
      "Investasi adaptasi pra-bencana yang konsisten menghasilkan rasio manfaat-biaya tinggi dan menjaga pemulihan manufaktur tetap singkat meski menghadapi gempa besar.",
    defaultParams: {
      hazardIntensityIdx: 74,
      mitigationAdaptationInvest: 3.1,
      buildingCodeResilience: 92,
      earlyWarningCoverage: 96,
      parametricInsuranceShare: 68,
      emergencyReserveBufferPct: 2.6,
      buildBackBetterStrength: 90,
      aidSamaritanHazardIdx: 16,
      payoutDisbursementLagDays: 18,
      fiscalDebtHeadroomIdx: 76,
    },
  },
  {
    id: "phl_pcip_typhoon",
    shortLabel: "Filipina Topan & Parametrik",
    episode: "Filipina — Risiko Topan, Obligasi Katastrofe & Asuransi Provinsi",
    categoryTag: "Benchmark Global",
    period: "2013–2025",
    contextSummary:
      "Rentannya wilayah terhadap topan super mendorong pemerintah daerah menguji skema asuransi parametrik dan obligasi bencana Bank Dunia guna menyediakan likuiditas cepat pasca-badai.",
    structuralLesson:
      "Asuransi parametrik mempercepat penyaluran kas ke pemerintah lokal dalam hitungan minggu, tetapi tetap harus diiringi penguatan kode bangunan dan drainase kota.",
    defaultParams: {
      hazardIntensityIdx: 82,
      mitigationAdaptationInvest: 1.2,
      buildingCodeResilience: 46,
      earlyWarningCoverage: 72,
      parametricInsuranceShare: 46,
      emergencyReserveBufferPct: 1.0,
      buildBackBetterStrength: 58,
      aidSamaritanHazardIdx: 54,
      payoutDisbursementLagDays: 32,
      fiscalDebtHeadroomIdx: 52,
    },
  },
  {
    id: "mex_fonden_catbond",
    shortLabel: "Meksiko FONDEN & CAT Bond",
    episode: "Meksiko — Dana Bencana FONDEN & Obligasi Katastrofe Multi-Bahaya",
    categoryTag: "Benchmark Global",
    period: "2006–2024",
    contextSummary:
      "Meksiko mempelopori penerbitan CAT bond lintas gempa dan badai tropis untuk mentransfer risiko puncak ke pasar modal global dan menjaga stabilitas anggaran federal.",
    structuralLesson:
      "Mentransfer ekor risiko bencana ke pasar global mencegah guncangan APBN yang memotong belanja infrastruktur dan kesehatan produktif.",
    defaultParams: {
      hazardIntensityIdx: 68,
      mitigationAdaptationInvest: 1.4,
      buildingCodeResilience: 58,
      earlyWarningCoverage: 76,
      parametricInsuranceShare: 64,
      emergencyReserveBufferPct: 1.8,
      buildBackBetterStrength: 66,
      aidSamaritanHazardIdx: 38,
      payoutDisbursementLagDays: 24,
      fiscalDebtHeadroomIdx: 66,
    },
  },
  {
    id: "cri_ccrif_caribbean",
    shortLabel: "Karibia CCRIF SPC",
    episode: "Karibia — Kolam Risiko Parametrik Regional CCRIF SPC",
    categoryTag: "Benchmark Global",
    period: "2007–2025",
    contextSummary:
      "Belasan negara kepulauan kecil menyatukan diversifikasi risiko badai dan gempa dalam satu kolam parametrik regional sehingga premi lebih efisien dan klaim cair dalam 14 hari.",
    structuralLesson:
      "Penyatuan risiko geografis lintas pulau memotong volatilitas premi asuransi dan menekan jeda likuiditas bagi negara berruang fiskal sempit.",
    defaultParams: {
      hazardIntensityIdx: 76,
      mitigationAdaptationInvest: 1.3,
      buildingCodeResilience: 52,
      earlyWarningCoverage: 74,
      parametricInsuranceShare: 74,
      emergencyReserveBufferPct: 1.4,
      buildBackBetterStrength: 62,
      aidSamaritanHazardIdx: 32,
      payoutDisbursementLagDays: 14,
      fiscalDebtHeadroomIdx: 48,
    },
  },
];

export function runDisasterClimateSimulation(
  rawParams: DisasterClimateParams
): DisasterClimateResult {
  const p: DisasterClimateParams = {
    hazardIntensityIdx: clamp(rawParams.hazardIntensityIdx, 10, 95),
    mitigationAdaptationInvest: clamp(
      rawParams.mitigationAdaptationInvest,
      0.2,
      4.0
    ),
    buildingCodeResilience: clamp(rawParams.buildingCodeResilience, 15, 95),
    earlyWarningCoverage: clamp(rawParams.earlyWarningCoverage, 20, 98),
    parametricInsuranceShare: clamp(rawParams.parametricInsuranceShare, 0, 85),
    emergencyReserveBufferPct: clamp(
      rawParams.emergencyReserveBufferPct,
      0.2,
      3.5
    ),
    buildBackBetterStrength: clamp(rawParams.buildBackBetterStrength, 10, 95),
    aidSamaritanHazardIdx: clamp(rawParams.aidSamaritanHazardIdx, 10, 90),
    payoutDisbursementLagDays: clamp(rawParams.payoutDisbursementLagDays, 5, 180),
    fiscalDebtHeadroomIdx: clamp(rawParams.fiscalDebtHeadroomIdx, 20, 95),
  };

  // 1. Direct Asset Loss (Expected Annual Loss % GDP) — strongly reduced by adaptation & building codes
  const hazardBasePct = 0.55 + Math.pow(p.hazardIntensityIdx / 100, 1.38) * 5.2;
  const mitigationMultiplier =
    1 -
    clamp(
      p.mitigationAdaptationInvest * 0.125 +
        (p.buildingCodeResilience - 15) * 0.0044 +
        (p.earlyWarningCoverage - 20) * 0.0018,
      0,
      0.72
    );
  const expectedAnnualLossPctGdp = round2(
    clamp(hazardBasePct * mitigationMultiplier, 0.25, 6.2)
  );

  // Baseline unmitigated loss used for computing Adaptation Benefit-Cost Ratio (BCR)
  const unmitigatedBaseLossPct = clamp(hazardBasePct * 1.04, 0.6, 6.5);
  const avoidedLossPctGdp = Math.max(
    0.05,
    unmitigatedBaseLossPct - expectedAnnualLossPctGdp
  );
  // Annualized present-value resilience return over 10-year infrastructure lifetime (discount factor ~3.2x annual flow)
  const adaptationBcrRatio = round2(
    clamp(
      (avoidedLossPctGdp * 2.45 + p.buildBackBetterStrength * 0.008) /
        Math.max(0.25, p.mitigationAdaptationInvest * 0.85),
      0.4,
      6.8
    )
  );

  // 2. Samaritan's Dilemma crowding-out effect on effective private/parametric insurance uptake
  const samaritanCrowdOut = Math.max(0, (p.aidSamaritanHazardIdx - 20) * 0.0052);
  const effectiveParametricShare = clamp(
    p.parametricInsuranceShare * (1 - samaritanCrowdOut),
    0,
    85
  );
  const reserveProtectionPct = clamp(p.emergencyReserveBufferPct * 11.5, 2, 34);
  const insuranceCoveragePct = round1(
    clamp(effectiveParametricShare * 0.86 + reserveProtectionPct * 0.72, 4, 94)
  );
  const insuranceProtectionGapPct = round1(
    clamp(100 - insuranceCoveragePct, 6, 96)
  );

  // 3. Payout Disbursement Lag -> Indirect Output Loss (Hallegatte business interruption multiplier)
  const lagFactor = Math.pow(p.payoutDisbursementLagDays / 45, 0.92);
  const indirectMultiplier = clamp(
    0.26 + lagFactor * 0.34 + (insuranceProtectionGapPct / 100) * 0.28 - p.earlyWarningCoverage * 0.0014,
    0.16,
    1.85
  );
  const indirectOutputLossPctGdp = round2(
    clamp(expectedAnnualLossPctGdp * indirectMultiplier, 0.1, 7.5)
  );
  const totalEconomicLossPctGdp = round2(
    expectedAnnualLossPctGdp + indirectOutputLossPctGdp
  );

  // 4. Recovery Duration (Months)
  const recoveryMonths = round1(
    clamp(
      4.5 +
        p.payoutDisbursementLagDays * 0.095 +
        expectedAnnualLossPctGdp * 4.4 +
        (insuranceProtectionGapPct / 100) * 8.5 -
        p.buildBackBetterStrength * 0.085 -
        p.fiscalDebtHeadroomIdx * 0.045,
      3.0,
      48.0
    )
  );

  // 5. Fiscal Deficit Shock (% GDP) buffered by parametric payouts, PFB reserve, and debt headroom
  const uninsuredFiscalBurden =
    totalEconomicLossPctGdp * (1 - effectiveParametricShare / 100 * 0.78);
  const fiscalDeficitShockPctGdp = round2(
    clamp(
      uninsuredFiscalBurden * 0.72 +
        p.aidSamaritanHazardIdx * 0.016 -
        p.emergencyReserveBufferPct * 0.36 -
        (p.fiscalDebtHeadroomIdx - 40) * 0.012,
      0.15,
      7.2
    )
  );

  // 6. Poverty Trap Risk (% vulnerable households pushed below poverty line after shock)
  const povertyTrapRiskPct = round1(
    clamp(
      1.8 +
        totalEconomicLossPctGdp * 2.15 +
        (p.payoutDisbursementLagDays / 180) * 9.5 +
        (insuranceProtectionGapPct / 100) * 5.8 -
        p.earlyWarningCoverage * 0.045 -
        p.buildBackBetterStrength * 0.032,
      1.0,
      32.0
    )
  );

  // 7. 4 Exposure Segments
  const rawSegments: DisasterExposureSegment[] = [
    {
      segmentId: "coastal_urban",
      label: "Kawasan Pesisir & Banjir Rob",
      description:
        "Kota pelabuhan, kawasan permukiman pesisir, dan jalur logistik yang terdampak kenaikan muka air laut.",
      directLossPctGdp: round2(
        clamp(expectedAnnualLossPctGdp * 1.18 - p.mitigationAdaptationInvest * 0.08, 0.15, 7.2)
      ),
      insuranceCoveragePct: round1(
        clamp(insuranceCoveragePct * 1.05, 5, 95)
      ),
      povertyRiskIdx: round1(
        clamp(22 + povertyTrapRiskPct * 2.2 - p.buildingCodeResilience * 0.16, 10, 96)
      ),
      structuralNote:
        "Tanggul pesisir, restorasi mangrove, dan drainase pompa memangkas kerugian tahunan berulang.",
    },
    {
      segmentId: "seismic_ring",
      label: "Zona Gempa & Infrastruktur Vital",
      description:
        "Jembatan, pelabuhan, pembangkit listrik, sekolah, dan rumah sakit di jalur patahan aktif.",
      directLossPctGdp: round2(
        clamp(
          expectedAnnualLossPctGdp * 1.28 - (p.buildingCodeResilience - 30) * 0.008,
          0.18,
          7.8
        )
      ),
      insuranceCoveragePct: round1(
        clamp(insuranceCoveragePct * 1.12 + p.emergencyReserveBufferPct * 3.0, 6, 97)
      ),
      povertyRiskIdx: round1(
        clamp(18 + povertyTrapRiskPct * 1.9 - p.earlyWarningCoverage * 0.14, 8, 92)
      ),
      structuralNote:
        "Kode bangunan tahan gempa dan asuransi aset negara (ABMN) menghentikan efek domino infrastruktur.",
    },
    {
      segmentId: "agri_rural",
      label: "Pertanian, Tambak & Desa Rentan",
      description:
        "Petani kecil dan petambak yang paling terpapar kekeringan, gagal panen, dan banjir bandang.",
      directLossPctGdp: round2(
        clamp(expectedAnnualLossPctGdp * 0.94 + p.hazardIntensityIdx * 0.004, 0.12, 6.2)
      ),
      insuranceCoveragePct: round1(
        clamp(insuranceCoveragePct * 0.68 - p.aidSamaritanHazardIdx * 0.08, 3, 86)
      ),
      povertyRiskIdx: round1(
        clamp(32 + povertyTrapRiskPct * 2.6 - effectiveParametricShare * 0.18, 14, 98)
      ),
      structuralNote:
        "Asuransi indeks cuaca parametrik cair cepat saat gagal panen tanpa survei lapangan berbulan-bulan.",
    },
    {
      segmentId: "msme_supply",
      label: "UMKM & Rantai Pasok Lokal",
      description:
        "Usaha kecil tanpa cadangan kas besar yang rentan tutup permanen bila dana pemulihan tersendat.",
      directLossPctGdp: round2(
        clamp(
          (expectedAnnualLossPctGdp * 0.72 + indirectOutputLossPctGdp * 0.45),
          0.14,
          6.8
        )
      ),
      insuranceCoveragePct: round1(
        clamp(insuranceCoveragePct * 0.78, 4, 90)
      ),
      povertyRiskIdx: round1(
        clamp(
          26 + (p.payoutDisbursementLagDays / 180) * 34 + povertyTrapRiskPct * 1.4 - p.buildBackBetterStrength * 0.12,
          12,
          97
        )
      ),
      structuralNote:
        "Jeda pencairan klaim di bawah 30 hari adalah penentu hidup-matinya UMKM pasca-bencana.",
    },
  ];

  // 8. 12-Year Dynamic Capital/Output Trajectory (Active Strategy vs Reactive No-Mitigation Path)
  const timeline: DisasterTimelinePoint[] = [];
  for (let y = 1; y <= 12; y++) {
    // Major disaster strike simulated at Year 3; Build Back Better & adaptation drive recovery rebound Years 4-12
    const tFromShock = y - 3;
    const shockDepth = totalEconomicLossPctGdp * 2.15;
    const reactiveDepth = unmitigatedBaseLossPct * 3.15;

    let capitalOutputIdx = 100;
    let reactiveNoMitigationIdx = 100;
    let fiscalDeficitPctGdp = 1.6;
    let reactiveDeficitPctGdp = 2.0;

    const adaptationDividend =
      (y - 1) * (p.mitigationAdaptationInvest * 0.34 + p.buildBackBetterStrength * 0.015);

    if (y < 3) {
      capitalOutputIdx = 100 + (y - 1) * 1.8 + adaptationDividend * 0.25;
      reactiveNoMitigationIdx = 100 + (y - 1) * 1.5;
      fiscalDeficitPctGdp = 1.5 + p.mitigationAdaptationInvest * 0.2;
      reactiveDeficitPctGdp = 1.9;
    } else {
      const recoveryRate = 0.26 + (1 / Math.max(4, recoveryMonths)) * 4.5 + p.buildBackBetterStrength * 0.0025;
      const shockResidual = shockDepth * Math.exp(-recoveryRate * tFromShock);
      const bbbRebound =
        tFromShock > 0
          ? Math.min(8.5, tFromShock * (p.buildBackBetterStrength - 30) * 0.018)
          : 0;
      capitalOutputIdx = 103.6 + adaptationDividend * 0.4 + bbbRebound - shockResidual;

      const reactiveResidual = reactiveDepth * Math.exp(-0.18 * tFromShock);
      reactiveNoMitigationIdx = 103.0 - reactiveResidual - tFromShock * 0.28;

      const deficitFade = Math.exp(-0.55 * tFromShock);
      fiscalDeficitPctGdp = 1.5 + fiscalDeficitShockPctGdp * deficitFade;
      reactiveDeficitPctGdp =
        2.0 + Math.max(fiscalDeficitShockPctGdp * 1.55, unmitigatedBaseLossPct * 1.15) * Math.exp(-0.36 * tFromShock);
    }

    const cumulativeAdaptationGainPct = round1(
      clamp(capitalOutputIdx - reactiveNoMitigationIdx, -4, 42)
    );

    timeline.push({
      year: y,
      label: `Thn ${y}`,
      capitalOutputIdx: round1(clamp(capitalOutputIdx, 70, 128)),
      reactiveNoMitigationIdx: round1(clamp(reactiveNoMitigationIdx, 62, 112)),
      fiscalDeficitPctGdp: round2(clamp(fiscalDeficitPctGdp, 0.8, 12.0)),
      reactiveDeficitPctGdp: round2(clamp(reactiveDeficitPctGdp, 1.0, 14.5)),
      cumulativeAdaptationGainPct,
    });
  }

  // 9. System Status Classification
  let disasterSystemStatus: DisasterSystemStatus;
  if (
    totalEconomicLossPctGdp <= 2.25 &&
    insuranceCoveragePct >= 58 &&
    recoveryMonths <= 14.5 &&
    fiscalDeficitShockPctGdp <= 1.25
  ) {
    disasterSystemStatus = "Ketahanan Iklim & Parametrik Optimal";
  } else if (
    p.aidSamaritanHazardIdx >= 65 &&
    insuranceCoveragePct < 36
  ) {
    disasterSystemStatus = "Jebakan Bantuan Ad-Hoc & Defisit Fiskal";
  } else if (
    insuranceProtectionGapPct >= 62 ||
    recoveryMonths >= 24.0 ||
    fiscalDeficitShockPctGdp >= 2.8
  ) {
    disasterSystemStatus = "Krisis Likuiditas & Jurang Asuransi";
  } else {
    disasterSystemStatus = "Rekonstruksi Terkendali & Adaptasi Tumbuh";
  }

  let policySummary: string;
  if (disasterSystemStatus === "Ketahanan Iklim & Parametrik Optimal") {
    policySummary =
      "Investasi mitigasi pra-bencana, kode bangunan tahan gempa, dan pencairan kilat asuransi parametrik berhasil menekan kerugian tahunan serta melindungi keseimbangan APBN.";
  } else if (disasterSystemStatus === "Rekonstruksi Terkendali & Adaptasi Tumbuh") {
    policySummary =
      "Strategi pemulihan dan rekonstruksi Build Back Better cukup menjaga stabilitas ekonomi, namun perlu mempertebal porsi asuransi parametrik untuk memperpendek jeda pemulihan.";
  } else if (disasterSystemStatus === "Jebakan Bantuan Ad-Hoc & Defisit Fiskal") {
    policySummary =
      "Ketergantungan tinggi pada bantuan darurat ad-hoc memicu Samaritan's Dilemma yang mendesak keluar proteksi asuransi dan membebani defisit fiskal secara berulang.";
  } else {
    policySummary =
      "Lebarnya jurang asuransi dan lambatnya pencairan dana pemulihan memperbesar kerugian output tidak langsung serta mendorong rumah tangga rentan masuk ke jebakan kemiskinan baru.";
  }

  return {
    expectedAnnualLossPctGdp,
    indirectOutputLossPctGdp,
    totalEconomicLossPctGdp,
    recoveryMonths,
    insuranceCoveragePct,
    insuranceProtectionGapPct,
    fiscalDeficitShockPctGdp,
    adaptationBcrRatio,
    povertyTrapRiskPct,
    disasterSystemStatus,
    segments: rawSegments,
    timeline,
    policySummary,
  };
}

export function buildMitigationBcrSweep(
  baseParams: DisasterClimateParams
): MitigationBcrSweepPoint[] {
  const levels = [0.2, 0.7, 1.2, 1.8, 2.4, 3.0, 3.5, 4.0];
  return levels.map((inv) => {
    const sim = runDisasterClimateSimulation({
      ...baseParams,
      mitigationAdaptationInvest: inv,
    });
    return {
      mitigationAdaptationInvest: inv,
      expectedAnnualLossPctGdp: sim.expectedAnnualLossPctGdp,
      totalEconomicLossPctGdp: sim.totalEconomicLossPctGdp,
      adaptationBcrRatio: sim.adaptationBcrRatio,
    };
  });
}

export function buildPayoutLagSweep(
  baseParams: DisasterClimateParams
): PayoutLagSweepPoint[] {
  const lags = [5, 15, 30, 50, 75, 105, 140, 180];
  return lags.map((days) => {
    const sim = runDisasterClimateSimulation({
      ...baseParams,
      payoutDisbursementLagDays: days,
    });
    return {
      payoutDisbursementLagDays: days,
      indirectOutputLossPctGdp: sim.indirectOutputLossPctGdp,
      recoveryMonths: sim.recoveryMonths,
      povertyTrapRiskPct: sim.povertyTrapRiskPct,
    };
  });
}

export function buildParametricSamaritanSweep(
  baseParams: DisasterClimateParams
): ParametricSamaritanSweepPoint[] {
  const shares = [0, 12, 24, 36, 48, 60, 72, 85];
  return shares.map((share) => {
    const simHighSam = runDisasterClimateSimulation({
      ...baseParams,
      parametricInsuranceShare: share,
      aidSamaritanHazardIdx: 82,
    });
    const simLowSam = runDisasterClimateSimulation({
      ...baseParams,
      parametricInsuranceShare: share,
      aidSamaritanHazardIdx: 18,
    });
    return {
      parametricInsuranceShare: share,
      deficitHighSamaritanPct: simHighSam.fiscalDeficitShockPctGdp,
      deficitLowSamaritanPct: simLowSam.fiscalDeficitShockPctGdp,
      recoveryHighSamaritanMo: simHighSam.recoveryMonths,
      recoveryLowSamaritanMo: simLowSam.recoveryMonths,
    };
  });
}

export function loadSavedDisasterScenarios(): SavedDisasterScenario[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_DISASTER_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveDisasterScenario(
  name: string,
  activeCase: DisasterCaseStudy,
  params: DisasterClimateParams,
  result: DisasterClimateResult
): SavedDisasterScenario[] {
  const existing = loadSavedDisasterScenarios();
  const nextItem: SavedDisasterScenario = {
    id: `disaster_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name,
    caseId: activeCase.id,
    caseLabel: activeCase.shortLabel,
    params: { ...params },
    totalEconomicLossPctGdp: result.totalEconomicLossPctGdp,
    recoveryMonths: result.recoveryMonths,
    insuranceCoveragePct: result.insuranceCoveragePct,
    fiscalDeficitShockPctGdp: result.fiscalDeficitShockPctGdp,
    disasterSystemStatus: result.disasterSystemStatus,
    createdAt: new Date().toISOString(),
  };
  const updated = [nextItem, ...existing].slice(0, 6);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(
        STORAGE_DISASTER_KEY,
        JSON.stringify(updated)
      );
    } catch {
      // ignore storage quota errors
    }
  }
  return updated;
}

export function deleteDisasterScenario(id: string): SavedDisasterScenario[] {
  const next = loadSavedDisasterScenarios().filter((s) => s.id !== id);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_DISASTER_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }
  return next;
}

export function clearDisasterScenarios(): SavedDisasterScenario[] {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(STORAGE_DISASTER_KEY);
    } catch {
      // ignore storage errors
    }
  }
  return [];
}
