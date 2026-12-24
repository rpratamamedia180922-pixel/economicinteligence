export type DemographicPhase =
  | "Bonus Demografi"
  | "Transisi"
  | "Masyarakat Menua"
  | "Super-Lansia";

export type PensionSustainabilityStatus =
  | "Berkelanjutan"
  | "Waspada"
  | "Tekanan Fiskal"
  | "Defisit Kritis";

export type SamuelsonAaronRegime =
  | "Fully-Funded Unggul"
  | "Seimbang (Golden Rule)"
  | "PAYG Unggul";

export interface DemographicPensionParams {
  /** Target Total Fertility Rate (births per woman) */
  tfr: number;
  /** Life expectancy at birth (years) */
  lifeExpectancy: number;
  /** Net migration per 1,000 residents per year */
  netMigrationPerThousand: number;
  /** Labor force participation rate of working-age pop (%) */
  laborForceParticipationPct: number;
  /** Share of workers in formal sector paying pension contributions (%) */
  formalityRatePct: number;
  /** Real annual wage / productivity growth g (%) */
  realWageGrowthPct: number;
  /** Normal statutory retirement age (years, 55–70) */
  retirementAge: number;
  /** Total pension contribution rate (% of formal wages) */
  contributionRatePct: number;
  /** Target pension replacement rate (% of final/avg formal wage) */
  targetReplacementRatePct: number;
  /** Weight on Fully-Funded pillar (0 = pure PAYG, 100 = pure Fully-Funded) */
  fundedSharePct: number;
  /** Real annual investment return r (%) on pension reserves */
  realAssetReturnPct: number;
  /** Initial accumulated pension reserve fund (% of GDP) */
  initialReservePctGdp: number;
}

export interface DemographicCountryProfile {
  id: string;
  country: string;
  shortLabel: string;
  periodLabel: string;
  subtitleId: string;
  noteId: string;
  keyLessonId: string;
  /** Relative 17-band age distribution (0-4, 5-9, ..., 75-79, 80+) summing to ~100 */
  initialCohorts: number[];
  /** Baseline TFR at t=0 before converging toward slider target */
  baseTfr: number;
  /** Initial formal retiree pension recipient coverage (%) */
  initialRecipientSharePct: number;
  /** Historical / current policy preset params */
  defaultParams: DemographicPensionParams;
  /** Editorial highlight metrics for benchmarking cards */
  benchmarkTag: string;
}

export interface CohortYearPoint {
  year: number;
  totalPopIndex: number;
  youthSharePct: number;
  workingSharePct: number;
  oldAgeSharePct: number;
  youthDependencyPct: number;
  oldAgeDependencyPct: number;
  totalDependencyPct: number;
  effectiveDependencyPct: number;
  phase: DemographicPhase;
  supportRatio: number;
  contributorGrowthPct: number;
  contributionPctGdp: number;
  benefitPctGdp: number;
  primaryBalancePctGdp: number;
  investmentIncomePctGdp: number;
  fiscalBalancePctGdp: number;
  reservePctGdp: number;
  effectiveReplacementRatePct: number;
}

export interface DemographicPensionResult {
  timeline: CohortYearPoint[];
  /** Peak year of demographic dividend (lowest total dependency ratio) */
  peakDividendYear: number;
  minTotalDependencyPct: number;
  /** First year when 65+ share >= 14% (aged society), or null if never reached by 2075 */
  agedSocietyYear: number | null;
  /** First year when 65+ share >= 20% (super-aged society), or null if never reached */
  superAgedYear: number | null;
  /** First year fiscal balance turns negative, or null */
  firstDeficitYear: number | null;
  /** First year accumulated pension reserve falls below 0, or null */
  depletionYear: number | null;
  /** Key snapshot points */
  snapshot2025: CohortYearPoint;
  snapshot2045: CohortYearPoint;
  snapshot2050: CohortYearPoint;
  snapshot2075: CohortYearPoint;
  /** Samuelson–Aaron long-run comparison (evaluated around 2050 support ratio) */
  avgContributorGrowthPct: number;
  naturalGrowthPct: number;
  samuelsonAaronGapPct: number;
  samuelsonRegime: SamuelsonAaronRegime;
  requiredContributionPaygPct: number;
  requiredContributionFfPct: number;
  requiredContributionHybridPct: number;
  sustainableReplacementPaygPct: number;
  sustainableReplacementFfPct: number;
  sustainableReplacementHybridPct: number;
  sustainabilityStatus: PensionSustainabilityStatus;
  /** Number of years within 2025–2075 enjoying total dependency ratio < 50% */
  bonusWindowYears: number;
  narrativeId: string;
}

export interface RetirementContributionCell {
  retirementAge: number;
  contributionRatePct: number;
  fiscalBalance2050PctGdp: number;
  reserve2050PctGdp: number;
  depletionYear: number | null;
}

export interface FormalityTfrCell {
  formalityRatePct: number;
  tfr: number;
  supportRatio2050: number;
  fiscalBalance2050PctGdp: number;
  oldAgeDependency2075Pct: number;
}

export interface SamuelsonSweepPoint {
  returnGapPct: number;
  realAssetReturnPct: number;
  requiredPaygPct: number;
  requiredHybridPct: number;
  requiredFfPct: number;
  sustainableRrPaygPct: number;
  sustainableRrFfPct: number;
}

export interface DemographicPreset {
  id: string;
  label: string;
  description: string;
  params: Partial<DemographicPensionParams>;
}

export interface SavedDemographicScenario {
  id: string;
  name: string;
  createdAt: string;
  profileId: string;
  countryLabel: string;
  params: DemographicPensionParams;
  dependency2050Pct: number;
  supportRatio2050: number;
  fiscalBalance2050PctGdp: number;
  reserve2075PctGdp: number;
  requiredContributionHybridPct: number;
  sustainabilityStatus: PensionSustainabilityStatus;
}

const STORAGE_KEY = "ei_demographic_pension_scenarios_v1";
const MAX_SAVED_SCENARIOS = 6;
const START_YEAR = 2025;
const END_YEAR = 2075;
const NUM_BANDS = 17; // 0-4, 5-9, ..., 75-79, 80+

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

function round2(v: number): number {
  return Math.round(v * 100) / 100;
}

export const DEMOGRAPHIC_COUNTRY_PROFILES: DemographicCountryProfile[] = [
  {
    id: "id_base",
    country: "Indonesia (Basis 2025–2075)",
    shortLabel: "Indonesia",
    periodLabel: "2025–2075",
    subtitleId: "Jendela bonus demografi puncak ~2030 dengan tantangan pekerja informal tinggi.",
    noteId:
      "Berdasarkan struktur kohort Indonesia mendekati 2025, proporsi pekerja informal masih di atas separuh angkatan kerja. Tanpa perluasan kepesertaan dan reformasi usia pensiun, risiko 'aging before getting rich' meningkat tajam selepas 2045.",
    keyLessonId:
      "Jendela bonus demografi akan menyempit cepat setelah 2035; formalisasi pasar kerja dan kenaikan usia pensiun bertahap menjadi penentu utama solvabilitas JP/JHT/Taspen.",
    benchmarkTag: "Kasus Utama · Bonus Demografi Akhir",
    initialCohorts: [
      7.9, 8.1, 8.2, 8.1, 8.0, 7.9, 7.6, 7.2, 6.7, 6.1, 5.4, 4.7, 3.9, 3.1, 2.3, 1.5, 1.3,
    ],
    baseTfr: 2.12,
    initialRecipientSharePct: 30,
    defaultParams: {
      tfr: 2.05,
      lifeExpectancy: 72.5,
      netMigrationPerThousand: -0.3,
      laborForceParticipationPct: 69,
      formalityRatePct: 42,
      realWageGrowthPct: 3.0,
      retirementAge: 58,
      contributionRatePct: 8.7,
      targetReplacementRatePct: 45,
      fundedSharePct: 35,
      realAssetReturnPct: 3.5,
      initialReservePctGdp: 8,
    },
  },
  {
    id: "id_reform",
    country: "Indonesia (Reformasi 2045)",
    shortLabel: "RI Reformasi",
    periodLabel: "2025–2075",
    subtitleId: "Skenario formalisasi 68%, usia pensiun 65 tahun, dan penguatan pilar Fully-Funded.",
    noteId:
      "Paket reformasi ini memodelkan konvergensi Indonesia menuju standar OECD menengah: perluasan perlindungan pekerja gig/UMKM, penyesuaian usia pensiun normal secara bertahap hingga 65 tahun, serta tata kelola aset dana pensiun yang lebih produktif.",
    keyLessonId:
      "Kombinasi formalisasi, usia pensiun 65, dan porsi tabungan terkapitalisasi mampu menjaga cadangan tetap positif melampaui 2075 dan membuka 'dividen demografi kedua'.",
    benchmarkTag: "Target Kebijakan · Indonesia Emas",
    initialCohorts: [
      7.9, 8.1, 8.2, 8.1, 8.0, 7.9, 7.6, 7.2, 6.7, 6.1, 5.4, 4.7, 3.9, 3.1, 2.3, 1.5, 1.3,
    ],
    baseTfr: 2.12,
    initialRecipientSharePct: 30,
    defaultParams: {
      tfr: 2.05,
      lifeExpectancy: 75.5,
      netMigrationPerThousand: 0.2,
      laborForceParticipationPct: 74,
      formalityRatePct: 68,
      realWageGrowthPct: 3.6,
      retirementAge: 65,
      contributionRatePct: 14.0,
      targetReplacementRatePct: 48,
      fundedSharePct: 55,
      realAssetReturnPct: 4.5,
      initialReservePctGdp: 12,
    },
  },
  {
    id: "jp_superaged",
    country: "Jepang (Masyarakat Super-Lansia)",
    shortLabel: "Jepang",
    periodLabel: "2025–2075",
    subtitleId: "Struktur umur tertua dunia dengan TFR rendah dan beban fiskal PAYG struktural.",
    noteId:
      "Jepang menunjukkan realitas pasca-bonus demografi: proporsi lansia 65+ sudah melampaui 29% sehingga menuntut tarif iuran tinggi, penundaan usia pensiun efektif, dan imbal hasil investasi GPIF untuk menahan tekanan APBN.",
    keyLessonId:
      "Ketika pertumbuhan penduduk dan upah sangat rendah (n+g < r), sistem PAYG murni menjadi rapuh sehingga negara super-lansia mengandalkan tabungan cadangan serta partisipasi kerja senior.",
    benchmarkTag: "Benchmark Global · Super-Lansia",
    initialCohorts: [
      3.5, 3.9, 4.3, 4.6, 4.9, 5.2, 5.6, 6.2, 6.7, 7.4, 8.1, 7.6, 6.6, 6.2, 6.5, 5.7, 7.0,
    ],
    baseTfr: 1.25,
    initialRecipientSharePct: 92,
    defaultParams: {
      tfr: 1.25,
      lifeExpectancy: 84.6,
      netMigrationPerThousand: 0.9,
      laborForceParticipationPct: 79,
      formalityRatePct: 88,
      realWageGrowthPct: 0.9,
      retirementAge: 65,
      contributionRatePct: 18.3,
      targetReplacementRatePct: 50,
      fundedSharePct: 25,
      realAssetReturnPct: 2.3,
      initialReservePctGdp: 38,
    },
  },
  {
    id: "kr_rapid",
    country: "Korea Selatan (Transisi Tercepat)",
    shortLabel: "Korea Selatan",
    periodLabel: "2025–2075",
    subtitleId: "Kesuburan terendah dunia dan percepatan ekstrem menuju krisis dana pensiun publik.",
    noteId:
      "Korea Selatan mengalami kompresi transisi demografi jauh lebih cepat dibanding Eropa atau Jepang. Tanpa kenaikan tarif iuran NPS dari 9% dan usia pensiun, dana pensiun nasional diproyeksikan menghadapi defisit tajam menjelang 2050-an.",
    keyLessonId:
      "Cadangan awal yang besar (42% PDB) dapat habis dalam satu generasi bila tarif iuran tertahan rendah saat TFR jatuh di bawah 1,0.",
    benchmarkTag: "Benchmark Global · Penuaan Ekstrem",
    initialCohorts: [
      2.9, 3.7, 4.4, 4.7, 5.9, 6.9, 6.8, 6.5, 7.4, 8.0, 8.6, 8.2, 7.7, 6.2, 4.3, 3.2, 4.6,
    ],
    baseTfr: 0.85,
    initialRecipientSharePct: 68,
    defaultParams: {
      tfr: 0.85,
      lifeExpectancy: 83.6,
      netMigrationPerThousand: 0.6,
      laborForceParticipationPct: 73,
      formalityRatePct: 82,
      realWageGrowthPct: 1.9,
      retirementAge: 63,
      contributionRatePct: 9.0,
      targetReplacementRatePct: 42,
      fundedSharePct: 30,
      realAssetReturnPct: 3.3,
      initialReservePctGdp: 42,
    },
  },
  {
    id: "sg_cpf",
    country: "Singapura (Model CPF Fully-Funded)",
    shortLabel: "Singapura",
    periodLabel: "2025–2075",
    subtitleId: "Akun tabungan pensiun individual wajib dengan iuran tinggi dan kapitalisasi penuh.",
    noteId:
      "Singapura menghindari beban utang pensiun antar-generasi dengan mewajibkan akumulasi aset penuh (CPF) sejak usia muda dan melengkapinya dengan migrasi selektif pekerja produktif.",
    keyLessonId:
      "Skema Fully-Funded berbasis iuran tinggi menciptakan bantalan fiskal kuat selama imbal hasil riil aset dijaga di atas pertumbuhan upah.",
    benchmarkTag: "Benchmark Global · Fully-Funded",
    initialCohorts: [
      3.9, 4.2, 4.6, 4.9, 6.0, 7.3, 8.0, 8.1, 7.7, 7.6, 7.4, 7.2, 6.8, 5.6, 4.4, 3.1, 3.2,
    ],
    baseTfr: 1.05,
    initialRecipientSharePct: 88,
    defaultParams: {
      tfr: 1.05,
      lifeExpectancy: 83.8,
      netMigrationPerThousand: 3.2,
      laborForceParticipationPct: 79,
      formalityRatePct: 92,
      realWageGrowthPct: 2.1,
      retirementAge: 65,
      contributionRatePct: 26.0,
      targetReplacementRatePct: 60,
      fundedSharePct: 95,
      realAssetReturnPct: 3.8,
      initialReservePctGdp: 90,
    },
  },
  {
    id: "se_ndc",
    country: "Swedia (Model NDC Hibrida)",
    shortLabel: "Swedia",
    periodLabel: "2025–2075",
    subtitleId: "Penyeimbang otomatis berbasis harapan hidup dengan kombinasi PAYG dan pilar aset.",
    noteId:
      "Swedia menggabungkan skema Notional Defined Contribution (NDC) dengan pilar kapitalisasi penuh (Premium Pension). Manfaat otomatis menyesuaikan kenaikan harapan hidup sehingga fiskal negara tetap netral.",
    keyLessonId:
      "Stabilitas pensiun tercapai bukan hanya lewat tarif iuran tinggi, tetapi lewat mekanisme aturan penyesuaian otomatis saat umur panjang meningkat.",
    benchmarkTag: "Benchmark Global · Hibrida NDC",
    initialCohorts: [
      5.2, 5.7, 5.9, 5.7, 5.9, 6.5, 7.0, 6.7, 6.4, 6.2, 6.1, 6.2, 5.5, 5.1, 4.9, 4.6, 6.3,
    ],
    baseTfr: 1.65,
    initialRecipientSharePct: 94,
    defaultParams: {
      tfr: 1.65,
      lifeExpectancy: 83.1,
      netMigrationPerThousand: 3.5,
      laborForceParticipationPct: 83,
      formalityRatePct: 93,
      realWageGrowthPct: 1.8,
      retirementAge: 66,
      contributionRatePct: 18.5,
      targetReplacementRatePct: 54,
      fundedSharePct: 50,
      realAssetReturnPct: 3.6,
      initialReservePctGdp: 45,
    },
  },
];

export const DEFAULT_DEMOGRAPHIC_PARAMS: DemographicPensionParams = {
  ...DEMOGRAPHIC_COUNTRY_PROFILES[0].defaultParams,
};

export const DEMOGRAPHIC_PRESETS: DemographicPreset[] = [
  {
    id: "status_quo",
    label: "Status Quo RI",
    description: "Usia pensiun 58, formalitas 42%, dan iuran saat ini.",
    params: { ...DEMOGRAPHIC_COUNTRY_PROFILES[0].defaultParams },
  },
  {
    id: "pension_65",
    label: "Usia Pensiun 65",
    description: "Menaikkan batas usia pensiun bertahap tanpa ubah formalitas.",
    params: { retirementAge: 65, contributionRatePct: 11.0 },
  },
  {
    id: "formal_push",
    label: "Formalisasi 70%",
    description: "Ekspansi iuran pekerja informal/UMKM dan partisipasi kerja.",
    params: { formalityRatePct: 70, laborForceParticipationPct: 75 },
  },
  {
    id: "funded_shift",
    label: "Pilar Fully-Funded",
    description: "Pergeseran ke porsi aset terkapitalisasi 80% dengan return 4,8%.",
    params: { fundedSharePct: 80, realAssetReturnPct: 4.8, contributionRatePct: 14.0 },
  },
];

/** Annual age-specific mortality rates adjusted by life expectancy relative to 72y */
function mortalityRateForBand(bandIdx: number, lifeExpectancy: number): number {
  // Base approximate mortality schedule at e0 = 72
  const base = [
    0.004, 0.001, 0.0008, 0.001, 0.0013, 0.0016, 0.002, 0.0028, 0.0042, 0.0065,
    0.010, 0.016, 0.025, 0.040, 0.064, 0.102, 0.175,
  ];
  const e0Shift = lifeExpectancy - 72;
  // Exponential survival improvement factor (~5% hazard drop per +1 year e0)
  const scale = Math.exp(-0.055 * e0Shift);
  return clamp(base[bandIdx] * scale, 0.0003, 0.35);
}

/** Smooth annuity-based Samuelson–Aaron equilibrium calculations */
export function computeSamuelsonMetrics(
  params: DemographicPensionParams,
  supportRatio: number,
  contributorGrowthPct: number
): {
  naturalGrowthPct: number;
  samuelsonAaronGapPct: number;
  samuelsonRegime: SamuelsonAaronRegime;
  requiredContributionPaygPct: number;
  requiredContributionFfPct: number;
  requiredContributionHybridPct: number;
  sustainableReplacementPaygPct: number;
  sustainableReplacementFfPct: number;
  sustainableReplacementHybridPct: number;
} {
  const g = params.realWageGrowthPct / 100;
  const r = params.realAssetReturnPct / 100;
  const n = contributorGrowthPct / 100;
  const naturalGrowthPct = (n + g) * 100;
  const samuelsonAaronGapPct = params.realAssetReturnPct - naturalGrowthPct;

  const samuelsonRegime: SamuelsonAaronRegime =
    samuelsonAaronGapPct > 0.35
      ? "Fully-Funded Unggul"
      : samuelsonAaronGapPct < -0.35
      ? "PAYG Unggul"
      : "Seimbang (Golden Rule)";

  const tWork = Math.max(15, Math.round(params.retirementAge - 20));
  const tRet = Math.max(5, Math.round(params.lifeExpectancy - params.retirementAge));

  // Real capitalization factor relative to wage growth: (1 + r) / (1 + g)
  const capRatio = (1 + r) / (1 + g);
  let fv = 0;
  for (let k = 0; k < tWork; k++) {
    fv += Math.pow(capRatio, k);
  }
  let pv = 0;
  for (let m = 1; m <= tRet; m++) {
    pv += Math.pow(1 / capRatio, m);
  }

  const safeSupport = Math.max(0.25, supportRatio);
  const rr = params.targetReplacementRatePct;
  const fundedW = clamp(params.fundedSharePct / 100, 0, 1);

  const requiredContributionPaygPct = rr / safeSupport;
  const requiredContributionFfPct = rr * (pv / Math.max(1, fv));
  const requiredContributionHybridPct =
    (1 - fundedW) * requiredContributionPaygPct + fundedW * requiredContributionFfPct;

  const sustainableReplacementPaygPct = params.contributionRatePct * safeSupport;
  const sustainableReplacementFfPct = params.contributionRatePct * (fv / Math.max(1, pv));
  const sustainableReplacementHybridPct =
    (1 - fundedW) * sustainableReplacementPaygPct + fundedW * sustainableReplacementFfPct;

  return {
    naturalGrowthPct: round2(naturalGrowthPct),
    samuelsonAaronGapPct: round2(samuelsonAaronGapPct),
    samuelsonRegime,
    requiredContributionPaygPct: round1(requiredContributionPaygPct),
    requiredContributionFfPct: round1(requiredContributionFfPct),
    requiredContributionHybridPct: round1(requiredContributionHybridPct),
    sustainableReplacementPaygPct: round1(sustainableReplacementPaygPct),
    sustainableReplacementFfPct: round1(sustainableReplacementFfPct),
    sustainableReplacementHybridPct: round1(sustainableReplacementHybridPct),
  };
}

export function runDemographicPensionSimulation(
  profile: DemographicCountryProfile,
  params: DemographicPensionParams
): DemographicPensionResult {
  const cohorts = [...profile.initialCohorts];
  const initialTotal = cohorts.reduce((a, b) => a + b, 0);
  const retirementAge = clamp(params.retirementAge, 55, 70);
  const fundedW = clamp(params.fundedSharePct / 100, 0, 1);

  const timeline: CohortYearPoint[] = [];
  let reservePctGdp = params.initialReservePctGdp;
  let prevContributors = 0;
  let recipientShare = clamp(profile.initialRecipientSharePct / 100, 0.15, 0.98);
  const targetRecipientShare = clamp((params.formalityRatePct / 100) * 0.92 + 0.08, 0.18, 0.98);

  let peakDividendYear = START_YEAR;
  let minTotalDependencyPct = Infinity;
  let agedSocietyYear: number | null = null;
  let superAgedYear: number | null = null;
  let firstDeficitYear: number | null = null;
  let depletionYear: number | null = null;
  let bonusWindowYears = 0;

  for (let t = 0; t <= END_YEAR - START_YEAR; t++) {
    const year = START_YEAR + t;
    const totalPop = cohorts.reduce((a, b) => a + b, 0);

    // Standard UN age bands (for demographic phase classification)
    const youth = cohorts[0] + cohorts[1] + cohorts[2]; // 0–14
    const workStd =
      cohorts[3] + cohorts[4] + cohorts[5] + cohorts[6] + cohorts[7] + cohorts[8] +
      cohorts[9] + cohorts[10] + cohorts[11] + cohorts[12]; // 15–64
    const old65 =
      cohorts[13] + cohorts[14] + cohorts[15] + cohorts[16]; // 65+

    const youthSharePct = (youth / totalPop) * 100;
    const workingSharePct = (workStd / totalPop) * 100;
    const oldAgeSharePct = (old65 / totalPop) * 100;

    const youthDependencyPct = (youth / Math.max(0.01, workStd)) * 100;
    const oldAgeDependencyPct = (old65 / Math.max(0.01, workStd)) * 100;
    const totalDependencyPct = youthDependencyPct + oldAgeDependencyPct;

    // Effective working & retired populations using statutory retirementAge (55–70)
    let workByR = 0;
    let retByR = 0;
    for (let i = 3; i < NUM_BANDS; i++) {
      const bandStart = i * 5;
      const bandEnd = bandStart + 5;
      const workFrac =
        bandEnd <= retirementAge
          ? 1
          : bandStart >= retirementAge
          ? 0
          : clamp((retirementAge - bandStart) / 5, 0, 1);
      workByR += cohorts[i] * workFrac;
      retByR += cohorts[i] * (1 - workFrac);
    }

    const effectiveDependencyPct = ((youth + retByR) / Math.max(0.01, workByR)) * 100;

    const phase: DemographicPhase =
      oldAgeSharePct >= 20
        ? "Super-Lansia"
        : oldAgeSharePct >= 14
        ? "Masyarakat Menua"
        : totalDependencyPct < 50
        ? "Bonus Demografi"
        : "Transisi";

    if (totalDependencyPct < minTotalDependencyPct) {
      minTotalDependencyPct = totalDependencyPct;
      peakDividendYear = year;
    }
    if (totalDependencyPct < 50) bonusWindowYears++;
    if (agedSocietyYear === null && oldAgeSharePct >= 14) agedSocietyYear = year;
    if (superAgedYear === null && oldAgeSharePct >= 20) superAgedYear = year;

    // Labor force & pension contributors
    const laborForce = workByR * (params.laborForceParticipationPct / 100);
    const contributors = laborForce * (params.formalityRatePct / 100);
    const eligibleRetirees = retByR * recipientShare;
    const supportRatio = contributors / Math.max(0.01, eligibleRetirees);

    const contributorGrowthPct =
      t === 0
        ? 0.4
        : ((contributors - prevContributors) / Math.max(0.01, prevContributors)) * 100;

    // Macro contributory wage bill (% of GDP)
    const formalWageBillPctGdp = clamp(
      52 * (params.formalityRatePct / 100) * (params.laborForceParticipationPct / 70),
      8,
      62
    );

    // Hybrid pension benefit accounting
    const contributionPctGdp = (params.contributionRatePct / 100) * formalWageBillPctGdp;
    const paygBenefitPctGdp =
      ((params.targetReplacementRatePct / 100) / Math.max(0.25, supportRatio)) *
      formalWageBillPctGdp;

    // Fully-funded component reflects exact annuity-implied cost / draw smoothed by capital return
    const saNow = computeSamuelsonMetrics(params, supportRatio, contributorGrowthPct);
    const ffCostRatio = saNow.requiredContributionFfPct / 100;
    const benefitPctGdp =
      (1 - fundedW) * paygBenefitPctGdp + fundedW * (ffCostRatio * formalWageBillPctGdp);

    const primaryBalancePctGdp = contributionPctGdp - benefitPctGdp;
    const investmentIncomePctGdp =
      reservePctGdp * (params.realAssetReturnPct / 100);
    const fiscalBalancePctGdp = primaryBalancePctGdp + investmentIncomePctGdp;

    if (firstDeficitYear === null && fiscalBalancePctGdp < -0.05) {
      firstDeficitYear = year;
    }

    // Reserve-to-GDP law of motion: R(t+1) = R(t) * (1+r)/(1+n+g) + primaryBalance(t)
    const gdpGrowthDec = clamp(
      contributorGrowthPct / 100 + params.realWageGrowthPct / 100,
      -0.05,
      0.12
    );
    const assetDrift = (1 + params.realAssetReturnPct / 100) / (1 + gdpGrowthDec);

    const effectiveReplacementRatePct =
      contributionPctGdp > 0 && reservePctGdp <= 0
        ? Math.min(
            params.targetReplacementRatePct,
            (contributionPctGdp / Math.max(0.01, benefitPctGdp)) *
              params.targetReplacementRatePct
          )
        : params.targetReplacementRatePct;

    timeline.push({
      year,
      totalPopIndex: round1((totalPop / initialTotal) * 100),
      youthSharePct: round1(youthSharePct),
      workingSharePct: round1(workingSharePct),
      oldAgeSharePct: round1(oldAgeSharePct),
      youthDependencyPct: round1(youthDependencyPct),
      oldAgeDependencyPct: round1(oldAgeDependencyPct),
      totalDependencyPct: round1(totalDependencyPct),
      effectiveDependencyPct: round1(effectiveDependencyPct),
      phase,
      supportRatio: round2(supportRatio),
      contributorGrowthPct: round2(contributorGrowthPct),
      contributionPctGdp: round2(contributionPctGdp),
      benefitPctGdp: round2(benefitPctGdp),
      primaryBalancePctGdp: round2(primaryBalancePctGdp),
      investmentIncomePctGdp: round2(investmentIncomePctGdp),
      fiscalBalancePctGdp: round2(fiscalBalancePctGdp),
      reservePctGdp: round1(reservePctGdp),
      effectiveReplacementRatePct: round1(effectiveReplacementRatePct),
    });

    // Advance reserve & retiree eligibility for next year
    reservePctGdp = clamp(reservePctGdp * assetDrift + primaryBalancePctGdp, -120, 220);
    if (depletionYear === null && reservePctGdp <= 0) {
      depletionYear = year + 1;
    }
    recipientShare = recipientShare + (targetRecipientShare - recipientShare) * 0.06;
    prevContributors = contributors;

    // Advance demographic cohorts by 1 year (Leslie-matrix style transitions)
    const nextCohorts = new Array<number>(NUM_BANDS).fill(0);
    const tfrBlend =
      t < 8
        ? profile.baseTfr + ((params.tfr - profile.baseTfr) * (t + 1)) / 8
        : params.tfr;
    const fertilePop =
      cohorts[3] + cohorts[4] + cohorts[5] + cohorts[6] + cohorts[7] + cohorts[8];
    const annualBirths = fertilePop * 0.49 * (tfrBlend / 30);

    // Annual net migration applied to young working-age cohorts (ages 20–39)
    const annualMigration = (params.netMigrationPerThousand / 1000) * totalPop;
    const migWeights = [0.22, 0.34, 0.28, 0.16]; // bands 4, 5, 6, 7

    for (let i = 0; i < NUM_BANDS; i++) {
      const mort = mortalityRateForBand(i, params.lifeExpectancy);
      const survivors = cohorts[i] * (1 - mort);
      if (i === NUM_BANDS - 1) {
        nextCohorts[i] += survivors;
      } else {
        nextCohorts[i] += survivors * 0.8;
        nextCohorts[i + 1] += survivors * 0.2;
      }
    }
    nextCohorts[0] += annualBirths;
    for (let k = 0; k < 4; k++) {
      nextCohorts[4 + k] = Math.max(0.01, nextCohorts[4 + k] + annualMigration * migWeights[k]);
    }

    for (let i = 0; i < NUM_BANDS; i++) {
      cohorts[i] = Math.max(0.01, nextCohorts[i]);
    }
  }

  const snapshot2025 = timeline[0];
  const snapshot2045 = timeline[20];
  const snapshot2050 = timeline[25];
  const snapshot2075 = timeline[50];

  const avgContributorGrowthPct =
    timeline.slice(5, 40).reduce((acc, p) => acc + p.contributorGrowthPct, 0) / 35;

  const samuelson = computeSamuelsonMetrics(
    params,
    snapshot2050.supportRatio,
    avgContributorGrowthPct
  );

  let sustainabilityStatus: PensionSustainabilityStatus;
  if (depletionYear !== null && depletionYear <= 2050) {
    sustainabilityStatus = "Defisit Kritis";
  } else if (depletionYear !== null || snapshot2050.fiscalBalancePctGdp < -1.0) {
    sustainabilityStatus = "Tekanan Fiskal";
  } else if (snapshot2050.fiscalBalancePctGdp < 0.2 || snapshot2075.reservePctGdp < 10) {
    sustainabilityStatus = "Waspada";
  } else {
    sustainabilityStatus = "Berkelanjutan";
  }

  const agedText = agedSocietyYear
    ? `memasuki fase Masyarakat Menua (lansia ≥14%) pada ${agedSocietyYear}`
    : "belum melewati ambang Masyarakat Menua hingga 2075";
  const reserveText = depletionYear
    ? `cadangan dana pensiun berisiko terkuras pada ${depletionYear}`
    : `cadangan tetap positif hingga 2075 (${snapshot2075.reservePctGdp.toFixed(1)}% PDB)`;

  const regimeReason =
    samuelson.samuelsonRegime === "Fully-Funded Unggul"
      ? `imbal hasil riil (${params.realAssetReturnPct.toFixed(1)}%) melampaui pertumbuhan alami n+g (${samuelson.naturalGrowthPct.toFixed(1)}%), sehingga pilar Fully-Funded lebih efisien secara aktuaria.`
      : samuelson.samuelsonRegime === "PAYG Unggul"
      ? `pertumbuhan alami n+g (${samuelson.naturalGrowthPct.toFixed(1)}%) melampaui imbal hasil riil (${params.realAssetReturnPct.toFixed(1)}%), memberi keunggulan bagi skema PAYG.`
      : `imbal hasil riil berada di sekitar kondisi Golden Rule (r ≈ n+g), membuat skema PAYG dan Fully-Funded relatif setara.`;

  const narrativeId =
    `${profile.country} mencapai rasio ketergantungan terendah (${minTotalDependencyPct.toFixed(1)}%) sekitar ${peakDividendYear}, lalu ${agedText}. ` +
    `Dengan konfigurasi saat ini, ${reserveText}. Berdasarkan teorema Samuelson–Aaron, ${regimeReason}`;

  return {
    timeline,
    peakDividendYear,
    minTotalDependencyPct: round1(minTotalDependencyPct),
    agedSocietyYear,
    superAgedYear,
    firstDeficitYear,
    depletionYear,
    snapshot2025,
    snapshot2045,
    snapshot2050,
    snapshot2075,
    avgContributorGrowthPct: round2(avgContributorGrowthPct),
    ...samuelson,
    sustainabilityStatus,
    bonusWindowYears,
    narrativeId,
  };
}

/** 2D Sweep 1: Statutory Retirement Age × Total Contribution Rate */
export function buildRetirementContributionSweep(
  profile: DemographicCountryProfile,
  params: DemographicPensionParams
): RetirementContributionCell[] {
  const ages = [56, 58, 60, 62, 65, 67, 70];
  const rates = [6, 9, 12, 15, 18, 22];
  const cells: RetirementContributionCell[] = [];

  for (const retirementAge of ages) {
    for (const contributionRatePct of rates) {
      const sim = runDemographicPensionSimulation(profile, {
        ...params,
        retirementAge,
        contributionRatePct,
      });
      cells.push({
        retirementAge,
        contributionRatePct,
        fiscalBalance2050PctGdp: sim.snapshot2050.fiscalBalancePctGdp,
        reserve2050PctGdp: sim.snapshot2050.reservePctGdp,
        depletionYear: sim.depletionYear,
      });
    }
  }
  return cells;
}

/** 2D Sweep 2: Labor Formality × Target TFR */
export function buildFormalityTfrSweep(
  profile: DemographicCountryProfile,
  params: DemographicPensionParams
): FormalityTfrCell[] {
  const formalities = [30, 42, 55, 68, 80, 92];
  const tfrs = [0.9, 1.3, 1.7, 2.1, 2.5, 2.9];
  const cells: FormalityTfrCell[] = [];

  for (const formalityRatePct of formalities) {
    for (const tfr of tfrs) {
      const sim = runDemographicPensionSimulation(profile, {
        ...params,
        formalityRatePct,
        tfr,
      });
      cells.push({
        formalityRatePct,
        tfr,
        supportRatio2050: sim.snapshot2050.supportRatio,
        fiscalBalance2050PctGdp: sim.snapshot2050.fiscalBalancePctGdp,
        oldAgeDependency2075Pct: sim.snapshot2075.oldAgeDependencyPct,
      });
    }
  }
  return cells;
}

/** 1D Sweep 3: Real Asset Return (r) vs Natural Growth (n+g) — Samuelson–Aaron crossover */
export function buildSamuelsonReturnSweep(
  profile: DemographicCountryProfile,
  params: DemographicPensionParams
): SamuelsonSweepPoint[] {
  const baseSim = runDemographicPensionSimulation(profile, params);
  const returns = [0.5, 1.5, 2.5, 3.0, 3.5, 4.0, 4.5, 5.5, 6.5];

  return returns.map((realAssetReturnPct) => {
    const sa = computeSamuelsonMetrics(
      { ...params, realAssetReturnPct },
      baseSim.snapshot2050.supportRatio,
      baseSim.avgContributorGrowthPct
    );
    return {
      returnGapPct: round2(realAssetReturnPct - sa.naturalGrowthPct),
      realAssetReturnPct,
      requiredPaygPct: sa.requiredContributionPaygPct,
      requiredHybridPct: sa.requiredContributionHybridPct,
      requiredFfPct: sa.requiredContributionFfPct,
      sustainableRrPaygPct: sa.sustainableReplacementPaygPct,
      sustainableRrFfPct: sa.sustainableReplacementFfPct,
    };
  });
}

// LocalStorage Persistence Helpers (max 6 scenarios)
function isValidScenario(item: unknown): item is SavedDemographicScenario {
  if (!item || typeof item !== "object") return false;
  const x = item as Record<string, unknown>;
  return (
    typeof x.id === "string" &&
    typeof x.name === "string" &&
    typeof x.profileId === "string" &&
    x.params !== null &&
    typeof x.params === "object" &&
    typeof x.dependency2050Pct === "number" &&
    typeof x.fiscalBalance2050PctGdp === "number"
  );
}

export function loadSavedDemographicScenarios(): SavedDemographicScenario[] {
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

export function saveDemographicScenario(
  name: string,
  profile: DemographicCountryProfile,
  params: DemographicPensionParams,
  result: DemographicPensionResult
): SavedDemographicScenario[] {
  const existing = loadSavedDemographicScenarios();
  const entry: SavedDemographicScenario = {
    id: `dem_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: name.trim(),
    createdAt: new Date().toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }),
    profileId: profile.id,
    countryLabel: profile.shortLabel,
    params: { ...params },
    dependency2050Pct: result.snapshot2050.totalDependencyPct,
    supportRatio2050: result.snapshot2050.supportRatio,
    fiscalBalance2050PctGdp: result.snapshot2050.fiscalBalancePctGdp,
    reserve2075PctGdp: result.snapshot2075.reservePctGdp,
    requiredContributionHybridPct: result.requiredContributionHybridPct,
    sustainabilityStatus: result.sustainabilityStatus,
  };
  const next = [entry, ...existing].slice(0, MAX_SAVED_SCENARIOS);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore quota errors
    }
  }
  return next;
}

export function deleteDemographicScenario(id: string): SavedDemographicScenario[] {
  const next = loadSavedDemographicScenarios().filter((s) => s.id !== id);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore quota errors
    }
  }
  return next;
}

export function clearDemographicScenarios(): SavedDemographicScenario[] {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore quota errors
    }
  }
  return [];
}
