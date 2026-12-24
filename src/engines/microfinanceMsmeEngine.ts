export interface MicrofinanceParams {
  lendingInterestRate: number; // 4 - 36 % suku bunga efektif kredit mikro/UMKM
  kurInterestSubsidy: number; // 0 - 14 % subsidi bunga program publik (KUR)
  groupLiabilityStrength: number; // 0 - 95 poin kekuatan tanggung renteng kelompok (Mekaar/Grameen)
  digitalCashflowScoring: number; // 10 - 95 poin penilaian arus kas digital (QRIS/dompet digital)
  collateralRequirement: number; // 0 - 100 % syarat agunan fisik terhadap plafon pinjaman
  mentoringGraduationSupport: number; // 10 - 95 poin pendampingan usaha & kurasi UMKM naik kelas
  creditGuaranteeCoverage: number; // 10 - 90 % cakupan penjaminan kredit (Askrindo/Jamkrindo)
  onboardingCostFriction: number; // 1.0 - 12.0 % biaya survei lapangan & verifikasi administrasi
  macroIncomeShock: number; // 0 - 75 poin tekanan daya beli & risiko gagal panen/usaha
  informalMoneylenderGap: number; // 10 - 95 poin kecepatan akses & jangkauan agen penggeser rentenir
}

export type MicrofinanceSystemStatus =
  | "Ekosistem Inklusif & UMKM Naik Kelas"
  | "Akses Terjaga & Risiko Terkendali"
  | "Jebakan Subsidi & Ketergantungan Kredit"
  | "Penjatahan Kredit & Lonjakan NPL";

export interface MsmeSegmentBreakdown {
  segmentId: "ultra_micro" | "micro_trade" | "small_graduating" | "agri_fishery";
  label: string;
  description: string;
  creditAccessIdx: number;
  segmentNplPct: number;
  graduationRatePct: number;
  structuralNote: string;
}

export interface MicrofinanceTimelinePoint {
  year: number;
  label: string;
  msmeGraduationRatePct: number;
  passiveSubsidyGraduationPct: number;
  nplDefaultRatePct: number;
  passiveSubsidyNplPct: number;
  inclusionAccessIdx: number;
}

export interface MicrofinanceResult {
  inclusionAccessIdx: number;
  msmeGraduationRatePct: number;
  nplDefaultRatePct: number;
  lenderNetYieldPct: number;
  fiscalSubsidyTrillionIdr: number;
  moneylenderDisplacementPct: number;
  creditRationingGapPct: number;
  effectiveCollateralBurdenPct: number;
  effectiveBorrowerRatePct: number;
  microfinanceStatus: MicrofinanceSystemStatus;
  segments: MsmeSegmentBreakdown[];
  timeline: MicrofinanceTimelinePoint[];
  policySummary: string;
}

export interface MicrofinanceCaseStudy {
  id: string;
  shortLabel: string;
  episode: string;
  categoryTag: string;
  period: string;
  contextSummary: string;
  structuralLesson: string;
  defaultParams: MicrofinanceParams;
}

export interface MicrofinancePreset {
  id: string;
  label: string;
  description: string;
  params: MicrofinanceParams;
}

export interface SavedMicrofinanceScenario {
  id: string;
  name: string;
  caseId: string;
  caseLabel: string;
  params: MicrofinanceParams;
  inclusionAccessIdx: number;
  msmeGraduationRatePct: number;
  nplDefaultRatePct: number;
  lenderNetYieldPct: number;
  microfinanceStatus: MicrofinanceSystemStatus;
  createdAt: string;
}

export interface StiglitzWeissRateSweepPoint {
  lendingInterestRate: number;
  lenderNetYieldPct: number;
  nplDefaultRatePct: number;
  creditRationingGapPct: number;
}

export interface DigitalGroupScoringSweepPoint {
  digitalCashflowScoring: number;
  nplDefaultRatePct: number;
  effectiveCollateralBurdenPct: number;
  moneylenderDisplacementPct: number;
}

export interface KurSubsidyGraduationSweepPoint {
  kurInterestSubsidy: number;
  fiscalSubsidyTrillionIdr: number;
  graduationStrongMentoringPct: number;
  graduationWeakMentoringPct: number;
}

const STORAGE_MICROFINANCE_KEY = "ei_microfinance_msme_scenarios_v1";

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export const DEFAULT_MICROFINANCE_PARAMS: MicrofinanceParams = {
  lendingInterestRate: 15,
  kurInterestSubsidy: 7,
  groupLiabilityStrength: 68,
  digitalCashflowScoring: 62,
  collateralRequirement: 36,
  mentoringGraduationSupport: 54,
  creditGuaranteeCoverage: 65,
  onboardingCostFriction: 4.5,
  macroIncomeShock: 14,
  informalMoneylenderGap: 66,
};

export const MICROFINANCE_PRESETS: MicrofinancePreset[] = [
  {
    id: "kur_digital_balanced",
    label: "Ekosistem KUR & Digital Berimbang",
    description:
      "Kombinasi skor arus kas QRIS 84 poin, pendampingan naik kelas 80 poin, dan subsidi terukur menekan NPL sekaligus memacu kelulusan UMKM.",
    params: {
      lendingInterestRate: 15,
      kurInterestSubsidy: 6,
      groupLiabilityStrength: 76,
      digitalCashflowScoring: 84,
      collateralRequirement: 20,
      mentoringGraduationSupport: 80,
      creditGuaranteeCoverage: 70,
      onboardingCostFriction: 2.5,
      macroIncomeShock: 10,
      informalMoneylenderGap: 82,
    },
  },
  {
    id: "cheap_credit_trap",
    label: "Jebakan Kredit Murah Tanpa Naik Kelas",
    description:
      "Subsidi bunga agresif 13% tanpa pendampingan usaha (16 poin) dan skor digital rendah (24 poin) menyedot APBN namun gagal meluluskan UMKM.",
    params: {
      lendingInterestRate: 16,
      kurInterestSubsidy: 13,
      groupLiabilityStrength: 28,
      digitalCashflowScoring: 24,
      collateralRequirement: 58,
      mentoringGraduationSupport: 16,
      creditGuaranteeCoverage: 45,
      onboardingCostFriction: 5.5,
      macroIncomeShock: 18,
      informalMoneylenderGap: 36,
    },
  },
  {
    id: "stiglitz_weiss_rationing",
    label: "Penjatahan Kredit Stiglitz–Weiss 32%",
    description:
      "Bunga pinjaman 32% memicu seleksi merugikan dan moral hazard sehingga NPL melonjak, imbal hasil bank anjlok, dan penjatahan kredit memburuk.",
    params: {
      lendingInterestRate: 32,
      kurInterestSubsidy: 1,
      groupLiabilityStrength: 18,
      digitalCashflowScoring: 22,
      collateralRequirement: 78,
      mentoringGraduationSupport: 24,
      creditGuaranteeCoverage: 20,
      onboardingCostFriction: 8.5,
      macroIncomeShock: 30,
      informalMoneylenderGap: 25,
    },
  },
  {
    id: "ultra_micro_qris",
    label: "Ultra Mikro & Arus Kas QRIS",
    description:
      "Penilaian riwayat transaksi QRIS 92 poin dan tanggung renteng kelompok 86 poin menggantikan agunan fisik untuk pedagang ultra mikro.",
    params: {
      lendingInterestRate: 17,
      kurInterestSubsidy: 4,
      groupLiabilityStrength: 86,
      digitalCashflowScoring: 92,
      collateralRequirement: 10,
      mentoringGraduationSupport: 74,
      creditGuaranteeCoverage: 60,
      onboardingCostFriction: 1.8,
      macroIncomeShock: 12,
      informalMoneylenderGap: 88,
    },
  },
];

export const MICROFINANCE_CASE_STUDIES: MicrofinanceCaseStudy[] = [
  {
    id: "idn_kur_bri_mekaar",
    shortLabel: "RI KUR, BRI & Mekaar",
    episode: "Indonesia — Ekosistem KUR, BRI Kupedes & PNM Mekaar",
    categoryTag: "Studi Kasus Indonesia",
    period: "2015–2025",
    contextSummary:
      "Kombinasi subsidi bunga KUR pemerintah, jaringan agen BRILink, serta kelompok tanggung renteng perempuan PNM Mekaar memperluas akses bagi jutaan pelaku ultra mikro dan mikro.",
    structuralLesson:
      "Tanggung renteng dan pendampingan lapangan menjaga NPL tetap terkendali tanpa agunan tanah, tetapi butuh penilaian QRIS dan pendampingan agar debitur KUR tidak terus berulang mengambil pinjaman bersubsidi.",
    defaultParams: { ...DEFAULT_MICROFINANCE_PARAMS },
  },
  {
    id: "idn_fintech_p2p",
    shortLabel: "RI Fintech P2P UMKM",
    episode: "Indonesia — Pinjaman P2P Produktif & Penilaian Arus Kas QRIS",
    categoryTag: "Studi Kasus Indonesia",
    period: "2019–2025",
    contextSummary:
      "Fintech P2P produktif memproses pengajuan secara cepat memakai jejak faktur digital dan QRIS tanpa agunan fisik, namun menanggung bunga efektif lebih tinggi (~24%) dan sensitif terhadap biaya akuisisi.",
    structuralLesson:
      "Skor arus kas digital menurunkan hambatan agunan hingga jauh di bawah bank konvensional, tetapi bila suku bunga menembus zona Stiglitz–Weiss (>24%), risiko gagal bayar ikut menanjak.",
    defaultParams: {
      lendingInterestRate: 24,
      kurInterestSubsidy: 0,
      groupLiabilityStrength: 16,
      digitalCashflowScoring: 86,
      collateralRequirement: 8,
      mentoringGraduationSupport: 46,
      creditGuaranteeCoverage: 28,
      onboardingCostFriction: 2.2,
      macroIncomeShock: 18,
      informalMoneylenderGap: 84,
    },
  },
  {
    id: "bgd_grameen_group",
    shortLabel: "Bangladesh Grameen",
    episode: "Bangladesh — Grameen Bank & Tanggung Renteng Kelompok",
    categoryTag: "Benchmark Global",
    period: "1983–2024",
    contextSummary:
      "Pelopor pembiayaan mikro tanpa agunan fisik yang mengandalkan seleksi sebaya, pertemuan mingguan kelompok perempuan, dan disiplin angsuran bertahap di pedesaan.",
    structuralLesson:
      "Mekanisme tanggung renteng kelompok (Ghatak–Guinnane) menekan seleksi merugikan dan moral hazard secara organik meski infrastruktur kredit digital masih terbatas.",
    defaultParams: {
      lendingInterestRate: 19,
      kurInterestSubsidy: 2,
      groupLiabilityStrength: 92,
      digitalCashflowScoring: 32,
      collateralRequirement: 0,
      mentoringGraduationSupport: 64,
      creditGuaranteeCoverage: 22,
      onboardingCostFriction: 5.5,
      macroIncomeShock: 20,
      informalMoneylenderGap: 78,
    },
  },
  {
    id: "ken_mpesa_mshwari",
    shortLabel: "Kenya M-Pesa/M-Shwari",
    episode: "Kenya — Kredit Mikro Seluler M-Pesa & M-Shwari",
    categoryTag: "Benchmark Global",
    period: "2012–2024",
    contextSummary:
      "Integrasi uang elektronik M-Pesa memungkinkan penilaian skor kredit instan dari riwayat isi ulang dan transaksi ritel harian dengan biaya administrasi nyaris nol.",
    structuralLesson:
      "Skor transaksi digital dan pencairan instan melalui ponsel menggeser rentenir informal dengan cepat, meski pinjaman nano jangka sangat pendek perlu pendampingan agar produktif.",
    defaultParams: {
      lendingInterestRate: 21,
      kurInterestSubsidy: 0,
      groupLiabilityStrength: 20,
      digitalCashflowScoring: 90,
      collateralRequirement: 5,
      mentoringGraduationSupport: 38,
      creditGuaranteeCoverage: 24,
      onboardingCostFriction: 1.4,
      macroIncomeShock: 18,
      informalMoneylenderGap: 92,
    },
  },
  {
    id: "ind_jandhan_mudra",
    shortLabel: "India Jan Dhan/Mudra",
    episode: "India — Arsitektur JAM (Jan Dhan, Aadhaar, UPI) & Mudra Yojana",
    categoryTag: "Benchmark Global",
    period: "2015–2025",
    contextSummary:
      "Identitas biometrik dan rel pembayaran real-time UPI memangkas biaya KYC serta mengintegrasikan ratusan juta usaha kecil ke rekening bank formal melalui kredit Mudra tanpa agunan.",
    structuralLesson:
      "Infrastruktur publik digital menurunkan biaya onboarding drastis, namun lonjakan kredit tanpa agunan tetap membutuhkan verifikasi arus kas dan pendampingan agar NPL tidak melebar.",
    defaultParams: {
      lendingInterestRate: 14,
      kurInterestSubsidy: 6,
      groupLiabilityStrength: 58,
      digitalCashflowScoring: 82,
      collateralRequirement: 18,
      mentoringGraduationSupport: 52,
      creditGuaranteeCoverage: 68,
      onboardingCostFriction: 1.6,
      macroIncomeShock: 16,
      informalMoneylenderGap: 76,
    },
  },
  {
    id: "bra_crediamigo",
    shortLabel: "Brasil Crediamigo",
    episode: "Brasil — Banco do Nordeste Crediamigo (Mikrokredit Terpandu)",
    categoryTag: "Benchmark Global",
    period: "1998–2024",
    contextSummary:
      "Memadukan kelompok solidaritas perkotaan dengan petugas kredit pendamping berorientasi bisnis di Timur Laut Brasil yang rentan kekeringan untuk mendorong peningkatan omzet UMKM.",
    structuralLesson:
      "Pendampingan manajemen kas aktif dan penjaminan kredit terukur mengakselerasi kelulusan usaha mikro ke pembiayaan komersial penuh dengan NPL sangat rendah.",
    defaultParams: {
      lendingInterestRate: 16,
      kurInterestSubsidy: 4,
      groupLiabilityStrength: 82,
      digitalCashflowScoring: 66,
      collateralRequirement: 12,
      mentoringGraduationSupport: 84,
      creditGuaranteeCoverage: 62,
      onboardingCostFriction: 3.4,
      macroIncomeShock: 16,
      informalMoneylenderGap: 74,
    },
  },
];

export function runMicrofinanceSimulation(
  rawParams: MicrofinanceParams
): MicrofinanceResult {
  const p: MicrofinanceParams = {
    lendingInterestRate: clamp(rawParams.lendingInterestRate, 4, 36),
    kurInterestSubsidy: clamp(rawParams.kurInterestSubsidy, 0, 14),
    groupLiabilityStrength: clamp(rawParams.groupLiabilityStrength, 0, 95),
    digitalCashflowScoring: clamp(rawParams.digitalCashflowScoring, 10, 95),
    collateralRequirement: clamp(rawParams.collateralRequirement, 0, 100),
    mentoringGraduationSupport: clamp(
      rawParams.mentoringGraduationSupport,
      10,
      95
    ),
    creditGuaranteeCoverage: clamp(rawParams.creditGuaranteeCoverage, 10, 90),
    onboardingCostFriction: clamp(rawParams.onboardingCostFriction, 1.0, 12.0),
    macroIncomeShock: clamp(rawParams.macroIncomeShock, 0, 75),
    informalMoneylenderGap: clamp(rawParams.informalMoneylenderGap, 10, 95),
  };

  // Effective rate paid by borrower after KUR interest subsidy
  const effectiveBorrowerRatePct = round1(
    clamp(p.lendingInterestRate - p.kurInterestSubsidy * 0.72, 2.5, 36.0)
  );

  // 1. Stiglitz-Weiss Adverse Selection & Moral Hazard Mechanism
  // Information symmetry buffer from group lending + QRIS cashflow scoring shifts optimal rate threshold upward
  const infoSymmetryBuffer =
    (p.groupLiabilityStrength * 0.042 + p.digitalCashflowScoring * 0.048) / 2;
  const swThresholdRate = 17.5 + infoSymmetryBuffer; // ~19-22%
  const rateExcess = Math.max(0, p.lendingInterestRate - swThresholdRate);
  const adverseSelectionMoralHazardPenalty = Math.pow(rateExcess, 1.52) * 0.34;

  // Mitigating risk factors
  const groupScreeningReduction = p.groupLiabilityStrength * 0.045;
  const digitalScreeningReduction = p.digitalCashflowScoring * 0.048;
  const guaranteeLossBuffer = p.creditGuaranteeCoverage * 0.025;
  const mentoringRiskCut = p.mentoringGraduationSupport * 0.024;
  const macroShockDrag = p.macroIncomeShock * 0.135;

  // Headline NPL Default Rate (%)
  const nplDefaultRatePct = round1(
    clamp(
      7.4 +
        adverseSelectionMoralHazardPenalty +
        macroShockDrag +
        Math.max(0, p.lendingInterestRate - 12) * 0.12 -
        groupScreeningReduction -
        digitalScreeningReduction -
        guaranteeLossBuffer -
        mentoringRiskCut,
      1.1,
      28.5
    )
  );

  // 2. Inverted-U Stiglitz-Weiss Net Lender Yield (%)
  // Gross lender yield scales with lending rate; effective loss absorbs NPL (weighted by unguaranteed share) + onboarding friction + cost of funds (4.8%)
  const unguaranteedShare = 1 - p.creditGuaranteeCoverage * 0.0045;
  const lossGivenDefaultFactor = 0.72 * unguaranteedShare;
  const effectiveOnboardingDrag =
    p.onboardingCostFriction *
    (1 - p.digitalCashflowScoring * 0.0052) *
    (1 - p.groupLiabilityStrength * 0.0022);
  const costOfFunds = 4.6;

  // Non-linear default loss escalation creates unmistakable inverted-U peak around 18-24% lending rate
  const expectedCreditLossPct =
    nplDefaultRatePct * lossGivenDefaultFactor +
    Math.pow(rateExcess, 1.65) * 0.24;

  const lenderNetYieldPct = round1(
    clamp(
      p.lendingInterestRate * 0.9 -
        costOfFunds -
        effectiveOnboardingDrag -
        expectedCreditLossPct,
      -12.0,
      14.5
    )
  );

  // 3. Physical Collateral Substitution & Effective Barrier
  // Group lending & QRIS digital cashflow scoring replace physical land/vehicle collateral demands
  const collateralSubstitutionPct =
    p.groupLiabilityStrength * 0.34 + p.digitalCashflowScoring * 0.42;
  const effectiveCollateralBurdenPct = round1(
    clamp(
      p.collateralRequirement * (1 - collateralSubstitutionPct / 118),
      0,
      92
    )
  );

  // 4. Stiglitz-Weiss Credit Rationing Gap (%)
  // Rationing increases if lender yield turns low/negative, lending rate exceeds Stiglitz-Weiss threshold, or collateral barrier stays high
  const yieldShortfallPenalty =
    lenderNetYieldPct < 2.2 ? (2.2 - lenderNetYieldPct) * 3.8 : 0;
  const swRationingPenalty = Math.pow(rateExcess, 1.32) * 1.15;
  const collateralExclusion = effectiveCollateralBurdenPct * 0.36;
  const onboardingExclusion = Math.max(0, p.onboardingCostFriction - 2.0) * 1.6;

  const creditRationingGapPct = round1(
    clamp(
      11.0 +
        yieldShortfallPenalty +
        swRationingPenalty +
        collateralExclusion +
        onboardingExclusion -
        p.creditGuaranteeCoverage * 0.14 -
        p.groupLiabilityStrength * 0.12 -
        p.digitalCashflowScoring * 0.14,
      4.0,
      78.0
    )
  );

  // 5. Financial Inclusion & Access Index (0-100)
  const inclusionAccessIdx = round1(
    clamp(
      52 +
        p.digitalCashflowScoring * 0.26 +
        p.groupLiabilityStrength * 0.22 +
        p.creditGuaranteeCoverage * 0.12 +
        p.kurInterestSubsidy * 0.55 -
        effectiveCollateralBurdenPct * 0.38 -
        creditRationingGapPct * 0.32 -
        p.onboardingCostFriction * 1.15,
      15,
      98
    )
  );

  // 6. Displacement of Informal Moneylenders / Rentenir (%)
  const moneylenderDisplacementPct = round1(
    clamp(
      24 +
        p.informalMoneylenderGap * 0.42 +
        p.digitalCashflowScoring * 0.24 +
        p.groupLiabilityStrength * 0.16 -
        effectiveCollateralBurdenPct * 0.34 -
        creditRationingGapPct * 0.26 -
        Math.max(0, effectiveBorrowerRatePct - 20) * 0.7,
      12,
      96
    )
  );

  // 7. Fiscal Cost of KUR Interest Subsidy & Guarantee (Rp Trillion / Year)
  const fiscalSubsidyTrillionIdr = round1(
    clamp(
      p.kurInterestSubsidy * 3.15 +
        p.creditGuaranteeCoverage * 0.14 +
        (nplDefaultRatePct > 8.5
          ? (nplDefaultRatePct - 8.5) * p.creditGuaranteeCoverage * 0.028
          : 0),
      1.5,
      68.0
    )
  );

  // 8. MSME Graduation Rate (%/year moving from subsidized micro to independent commercial bankability)
  // Mentoring multiplies effectiveness of credit access & KUR subsidy; excessive subsidy with weak mentoring induces dependency
  const mentoringMultiplier = 0.42 + p.mentoringGraduationSupport / 118;
  const dependencyTrapPenalty =
    p.kurInterestSubsidy > 7 && p.mentoringGraduationSupport < 45
      ? (p.kurInterestSubsidy - 7) * (45 - p.mentoringGraduationSupport) * 0.032
      : 0;
  const subsidyLift =
    Math.min(p.kurInterestSubsidy, 9) * 0.48 * mentoringMultiplier -
    dependencyTrapPenalty;

  const msmeGraduationRatePct = round1(
    clamp(
      3.8 +
        p.mentoringGraduationSupport * 0.165 +
        p.digitalCashflowScoring * 0.068 +
        p.groupLiabilityStrength * 0.038 +
        inclusionAccessIdx * 0.052 +
        subsidyLift -
        nplDefaultRatePct * 0.42 -
        p.macroIncomeShock * 0.075 -
        Math.max(0, effectiveBorrowerRatePct - 18) * 0.24,
      2.2,
      34.0
    )
  );

  // 9. 4 MSME Risk Segments
  const rawSegments: MsmeSegmentBreakdown[] = [
    {
      segmentId: "ultra_micro",
      label: "Ultra Mikro (PNM Mekaar / Perempuan)",
      description:
        "Usaha rumahan tanpa agunan sertifikat; sangat bergantung pada tanggung renteng kelompok.",
      creditAccessIdx: round1(
        clamp(
          38 +
            p.groupLiabilityStrength * 0.48 +
            p.digitalCashflowScoring * 0.22 +
            p.informalMoneylenderGap * 0.14 -
            effectiveCollateralBurdenPct * 0.46,
          12,
          98
        )
      ),
      segmentNplPct: round1(
        clamp(
          nplDefaultRatePct * 0.85 +
            (60 - p.groupLiabilityStrength) * 0.055 +
            p.macroIncomeShock * 0.04,
          0.9,
          26.0
        )
      ),
      graduationRatePct: round1(
        clamp(msmeGraduationRatePct * 0.82 + p.groupLiabilityStrength * 0.03, 1.5, 30.0)
      ),
      structuralNote:
        "Disiplin kelompok sebaya menggantikan kebutuhan agunan fisik di lapisan paling bawah.",
    },
    {
      segmentId: "micro_trade",
      label: "Mikro Dagang, Warung & Kuliner",
      description:
        "Perputaran kas harian cepat; kandidat utama penilaian arus kas digital berbasis QRIS.",
      creditAccessIdx: round1(
        clamp(
          46 +
            p.digitalCashflowScoring * 0.44 +
            p.informalMoneylenderGap * 0.18 -
            effectiveCollateralBurdenPct * 0.3,
          18,
          98
        )
      ),
      segmentNplPct: round1(
        clamp(
          nplDefaultRatePct * 0.92 - p.digitalCashflowScoring * 0.025,
          1.0,
          25.0
        )
      ),
      graduationRatePct: round1(
        clamp(
          msmeGraduationRatePct * 1.05 + p.digitalCashflowScoring * 0.028,
          2.5,
          36.0
        )
      ),
      structuralNote:
        "Riwayat transaksi QRIS memotong asimetri informasi & menggeser rentenir harian.",
    },
    {
      segmentId: "small_graduating",
      label: "Usaha Kecil Naik Kelas",
      description:
        "Ekspansi mesin, pembukuan teraudit, & transisi dari KUR bersubsidi ke kredit komersial.",
      creditAccessIdx: round1(
        clamp(
          44 +
            p.creditGuaranteeCoverage * 0.28 +
            p.mentoringGraduationSupport * 0.26 +
            p.digitalCashflowScoring * 0.18 -
            creditRationingGapPct * 0.25,
          16,
          97
        )
      ),
      segmentNplPct: round1(
        clamp(
          nplDefaultRatePct * 0.88 - p.mentoringGraduationSupport * 0.02,
          1.0,
          24.0
        )
      ),
      graduationRatePct: round1(
        clamp(
          msmeGraduationRatePct * 1.24 + p.mentoringGraduationSupport * 0.04,
          3.0,
          40.0
        )
      ),
      structuralNote:
        "Pendampingan pembukuan dan penjaminan menjadi jembatan utama lepas dari subsidi KUR.",
    },
    {
      segmentId: "agri_fishery",
      label: "Pertanian Rakyat & Nelayan",
      description:
        "Siklus arus kas musiman panen/melaut; paling peka terhadap guncangan iklim & ongkos survei desa.",
      creditAccessIdx: round1(
        clamp(
          28 +
            p.creditGuaranteeCoverage * 0.26 +
            p.groupLiabilityStrength * 0.28 -
            p.onboardingCostFriction * 1.8 -
            p.macroIncomeShock * 0.22,
          10,
          94
        )
      ),
      segmentNplPct: round1(
        clamp(
          nplDefaultRatePct * 1.26 + p.macroIncomeShock * 0.065,
          1.8,
          32.0
        )
      ),
      graduationRatePct: round1(
        clamp(msmeGraduationRatePct * 0.74, 1.4, 28.0)
      ),
      structuralNote:
        "Membutuhkan grace period panen, koperasi kelompok, serta penjaminan risiko cuaca.",
    },
  ];

  // 10. 10-Year Dynamic Trajectory (Active Policy vs Passive Subsidy-Only Baseline)
  const timeline: MicrofinanceTimelinePoint[] = [];
  for (let y = 1; y <= 10; y++) {
    const tNorm = (y - 1) / 9;
    const digitalLearningDividend =
      tNorm *
      ((p.mentoringGraduationSupport - 40) * 0.075 +
        (p.digitalCashflowScoring - 45) * 0.055);
    const activeGrad = round1(
      clamp(
        msmeGraduationRatePct * (0.76 + tNorm * 0.34) + digitalLearningDividend,
        2.0,
        38.0
      )
    );
    const activeNpl = round1(
      clamp(
        nplDefaultRatePct -
          tNorm *
            ((p.digitalCashflowScoring - 40) * 0.032 +
              (p.groupLiabilityStrength - 40) * 0.025) +
          p.macroIncomeShock * 0.04 * Math.exp(-(y - 1) * 0.4),
        1.0,
        29.0
      )
    );
    const activeInc = round1(
      clamp(
        inclusionAccessIdx - 5 + tNorm * (8.5 + (p.digitalCashflowScoring - 40) * 0.08),
        15,
        99
      )
    );

    // Passive subsidy-only counterfactual: stagnates graduation & drifts NPL up due to repeat subsidy dependence
    const passiveGrad = round1(
      clamp(msmeGraduationRatePct * 0.62 - tNorm * 1.4, 1.8, 18.0)
    );
    const passiveNpl = round1(
      clamp(nplDefaultRatePct + 1.6 + tNorm * 2.8, 2.5, 30.0)
    );

    timeline.push({
      year: y,
      label: `Thn ${y}`,
      msmeGraduationRatePct: activeGrad,
      passiveSubsidyGraduationPct: passiveGrad,
      nplDefaultRatePct: activeNpl,
      passiveSubsidyNplPct: passiveNpl,
      inclusionAccessIdx: activeInc,
    });
  }

  // 11. Ecosystem Status Classification
  let microfinanceStatus: MicrofinanceSystemStatus;
  if (
    nplDefaultRatePct >= 9.2 ||
    lenderNetYieldPct <= 0.5 ||
    creditRationingGapPct >= 44
  ) {
    microfinanceStatus = "Penjatahan Kredit & Lonjakan NPL";
  } else if (
    msmeGraduationRatePct >= 18.5 &&
    inclusionAccessIdx >= 74 &&
    nplDefaultRatePct <= 4.8
  ) {
    microfinanceStatus = "Ekosistem Inklusif & UMKM Naik Kelas";
  } else if (
    (p.kurInterestSubsidy >= 8 && p.mentoringGraduationSupport < 45) ||
    msmeGraduationRatePct < 11.5
  ) {
    microfinanceStatus = "Jebakan Subsidi & Ketergantungan Kredit";
  } else {
    microfinanceStatus = "Akses Terjaga & Risiko Terkendali";
  }

  let policySummary: string;
  if (microfinanceStatus === "Ekosistem Inklusif & UMKM Naik Kelas") {
    policySummary =
      "Penilaian arus kas digital (QRIS), tanggung renteng kelompok, dan pendampingan usaha menekan gagal bayar sekaligus meluluskan UMKM ke kredit komersial sambil menggeser rentenir.";
  } else if (microfinanceStatus === "Akses Terjaga & Risiko Terkendali") {
    policySummary =
      "Penyaluran kredit dan rasio NPL berada pada rentang sehat, tetapi penguatan pendampingan naik kelas dan perluasan jejak digital dibutuhkan untuk mempercepat kelulusan UMKM.";
  } else if (microfinanceStatus === "Jebakan Subsidi & Ketergantungan Kredit") {
    policySummary =
      "Subsidi bunga tinggi tanpa pendampingan pembukuan dan skor arus kas digital menciptakan debitur berulang yang boros fiskal namun minim UMKM yang berhasil naik kelas.";
  } else {
    policySummary =
      "Suku bunga efektif melampaui ambang Stiglitz–Weiss atau agunan fisik terlalu tinggi memicu seleksi merugikan, lonjakan NPL, penyusutan imbal hasil bank, dan penjatahan kredit tajam.";
  }

  return {
    inclusionAccessIdx,
    msmeGraduationRatePct,
    nplDefaultRatePct,
    lenderNetYieldPct,
    fiscalSubsidyTrillionIdr,
    moneylenderDisplacementPct,
    creditRationingGapPct,
    effectiveCollateralBurdenPct,
    effectiveBorrowerRatePct,
    microfinanceStatus,
    segments: rawSegments,
    timeline,
    policySummary,
  };
}

export function buildStiglitzWeissRateSweep(
  baseParams: MicrofinanceParams
): StiglitzWeissRateSweepPoint[] {
  const rates = [4, 8, 12, 16, 20, 24, 28, 32, 36];
  return rates.map((rate) => {
    const sim = runMicrofinanceSimulation({
      ...baseParams,
      lendingInterestRate: rate,
    });
    return {
      lendingInterestRate: rate,
      lenderNetYieldPct: sim.lenderNetYieldPct,
      nplDefaultRatePct: sim.nplDefaultRatePct,
      creditRationingGapPct: sim.creditRationingGapPct,
    };
  });
}

export function buildDigitalGroupScoringSweep(
  baseParams: MicrofinanceParams
): DigitalGroupScoringSweepPoint[] {
  const scores = [10, 22, 34, 46, 58, 70, 82, 95];
  return scores.map((score) => {
    const sim = runMicrofinanceSimulation({
      ...baseParams,
      digitalCashflowScoring: score,
    });
    return {
      digitalCashflowScoring: score,
      nplDefaultRatePct: sim.nplDefaultRatePct,
      effectiveCollateralBurdenPct: sim.effectiveCollateralBurdenPct,
      moneylenderDisplacementPct: sim.moneylenderDisplacementPct,
    };
  });
}

export function buildKurSubsidyGraduationSweep(
  baseParams: MicrofinanceParams
): KurSubsidyGraduationSweepPoint[] {
  const subsidies = [0, 2, 4, 6, 8, 10, 12, 14];
  return subsidies.map((sub) => {
    const simStrong = runMicrofinanceSimulation({
      ...baseParams,
      kurInterestSubsidy: sub,
      mentoringGraduationSupport: 85,
    });
    const simWeak = runMicrofinanceSimulation({
      ...baseParams,
      kurInterestSubsidy: sub,
      mentoringGraduationSupport: 20,
    });
    return {
      kurInterestSubsidy: sub,
      fiscalSubsidyTrillionIdr: simStrong.fiscalSubsidyTrillionIdr,
      graduationStrongMentoringPct: simStrong.msmeGraduationRatePct,
      graduationWeakMentoringPct: simWeak.msmeGraduationRatePct,
    };
  });
}

export function loadSavedMicrofinanceScenarios(): SavedMicrofinanceScenario[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_MICROFINANCE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveMicrofinanceScenario(
  name: string,
  activeCase: MicrofinanceCaseStudy,
  params: MicrofinanceParams,
  result: MicrofinanceResult
): SavedMicrofinanceScenario[] {
  const existing = loadSavedMicrofinanceScenarios();
  const nextItem: SavedMicrofinanceScenario = {
    id: `msme_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name,
    caseId: activeCase.id,
    caseLabel: activeCase.shortLabel,
    params: { ...params },
    inclusionAccessIdx: result.inclusionAccessIdx,
    msmeGraduationRatePct: result.msmeGraduationRatePct,
    nplDefaultRatePct: result.nplDefaultRatePct,
    lenderNetYieldPct: result.lenderNetYieldPct,
    microfinanceStatus: result.microfinanceStatus,
    createdAt: new Date().toISOString(),
  };
  const updated = [nextItem, ...existing].slice(0, 6);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(
        STORAGE_MICROFINANCE_KEY,
        JSON.stringify(updated)
      );
    } catch {
      // ignore storage quota errors
    }
  }
  return updated;
}

export function deleteMicrofinanceScenario(
  id: string
): SavedMicrofinanceScenario[] {
  const next = loadSavedMicrofinanceScenarios().filter((s) => s.id !== id);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(
        STORAGE_MICROFINANCE_KEY,
        JSON.stringify(next)
      );
    } catch {
      // ignore storage errors
    }
  }
  return next;
}

export function clearMicrofinanceScenarios(): SavedMicrofinanceScenario[] {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(STORAGE_MICROFINANCE_KEY);
    } catch {
      // ignore storage errors
    }
  }
  return [];
}
