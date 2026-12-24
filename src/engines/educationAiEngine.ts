export type HumanCapitalStatus =
  | "Ekspansi Inklusif Berbasis AI"
  | "Transformasi Berimbang"
  | "Polarisasi Keterampilan"
  | "Jebakan Otomasi & Mutu Rendah";

export interface EducationAiParams {
  /** Public & private education spending (% of GDP, 2.0–7.0%) */
  educationSpendingPctGdp: number;
  /** Learning quality / teacher effectiveness (PISA-equivalent score, 340–560) */
  learningQualityPisa: number;
  /** Share of graduates in STEM & applied industrial vocational tracks (10–65%) */
  stemVocationalSharePct: number;
  /** Annual pace of AI & automation task adoption (%/yr, 0.5–8.5%) */
  aiAdoptionSpeedPctYr: number;
  /** Share of AI deployment augmenting workers vs pure replacement (15–85%) */
  aiAugmentationRatioPct: number;
  /** Reskilling & lifelong learning coverage for exposed workers (5–80%) */
  reskillingCoveragePct: number;
  /** Mincer wage return per quality-adjusted year of schooling (4.0–14.0%) */
  mincerReturnPct: number;
  /** Industry-curriculum link-and-match index (20–95%) */
  industryLinkMatchPct: number;
  /** Regional digital & schooling access gap (5–60%) */
  regionalDigitalGapPct: number;
  /** New technology-complementing task reinstatement rate (%/yr, 0.5–6.0%) */
  newTaskReinstatementPct: number;
}

export interface EducationCaseStudy {
  id: string;
  episode: string;
  shortLabel: string;
  periodLabel: string;
  categoryTag: string;
  subtitleId: string;
  noteId: string;
  keyLessonId: string;
  defaultParams: EducationAiParams;
}

export interface EducationYearPoint {
  year: number;
  humanCapitalIdx: number;
  tfpGrowthPct: number;
  avgRealWageIdx: number;
  automatedTaskSharePct: number;
  newTaskSharePct: number;
  structuralUnempPct: number;
}

export interface SkillGroupImpact {
  group: string;
  shortGroup: string;
  workforceSharePct: number;
  automationRiskPct: number;
  realWageGrowth2045Pct: number;
  employmentShiftPct: number;
}

export interface EducationAiResult {
  humanCapital2045Idx: number;
  avgTfpGrowthPct: number;
  realWage2045Idx: number;
  peakStructuralUnempPct: number;
  endingStructuralUnempPct: number;
  automatedTask2045Pct: number;
  newTask2045Pct: number;
  skillPremiumRatio: number;
  spendingEfficiencyScore: number;
  inclusiveGrowthScore: number;
  status: HumanCapitalStatus;
  timeline: EducationYearPoint[];
  skillGroups: SkillGroupImpact[];
  narrativeId: string;
}

export interface AiQualityCell {
  aiAdoptionSpeedPctYr: number;
  learningQualityPisa: number;
  humanCapital2045Idx: number;
  avgTfpGrowthPct: number;
}

export interface StemReskillCell {
  stemVocationalSharePct: number;
  reskillingCoveragePct: number;
  endingStructuralUnempPct: number;
  skillPremiumRatio: number;
}

export interface QualitySpendingSweepPoint {
  learningQualityPisa: number;
  humanCapital2045Idx: number;
  avgTfpGrowthPct: number;
  spendingEfficiencyScore: number;
}

export interface EducationPreset {
  id: string;
  label: string;
  description: string;
  params: Partial<EducationAiParams>;
}

export interface SavedEducationScenario {
  id: string;
  name: string;
  createdAt: string;
  caseId: string;
  episodeLabel: string;
  params: EducationAiParams;
  humanCapital2045Idx: number;
  avgTfpGrowthPct: number;
  skillPremiumRatio: number;
  endingStructuralUnempPct: number;
  status: HumanCapitalStatus;
}

const STORAGE_KEY = "ei_education_ai_scenarios_v1";
const MAX_SAVED_SCENARIOS = 6;
const START_YEAR = 2025;
const END_YEAR = 2045;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

function round2(v: number): number {
  return Math.round(v * 100) / 100;
}

export const EDUCATION_CASE_STUDIES: EducationCaseStudy[] = [
  {
    id: "id_spending_quality",
    episode: "Indonesia — Belanja 20% & Reformasi Mutu Belajar",
    shortLabel: "RI Mutu Belajar",
    periodLabel: "2025–2045",
    categoryTag: "Kasus RI · Efisiensi Anggaran Pendidikan",
    subtitleId:
      "Mandat anggaran pendidikan 20% APBN berhadapan dengan tantangan literasi numerasi PISA dan kesenjangan guru daerah.",
    noteId:
      "Belanja pendidikan Indonesia yang besar belum otomatis berbanding lurus dengan kualitas belajar (skor PISA ~370–380). Penguatan pelatihan guru, pengurangan ketimpangan akses digital daerah, serta link-and-match vokasi menentukan apakah angkatan kerja siap menyambut 2045.",
    keyLessonId:
      "Meningkatkan mutu belajar (PISA) dan keterhubungan industri memberikan imbal hasil produktivitas jauh lebih tinggi daripada sekadar menaikkan anggaran nominal.",
    defaultParams: {
      educationSpendingPctGdp: 3.8,
      learningQualityPisa: 382,
      stemVocationalSharePct: 26,
      aiAdoptionSpeedPctYr: 3.8,
      aiAugmentationRatioPct: 48,
      reskillingCoveragePct: 24,
      mincerReturnPct: 7.4,
      industryLinkMatchPct: 46,
      regionalDigitalGapPct: 38,
      newTaskReinstatementPct: 2.2,
    },
  },
  {
    id: "id_ai_services",
    episode: "Indonesia — Adopsi AI di Jasa Digital & Manufaktur",
    shortLabel: "RI Adopsi AI",
    periodLabel: "2025–2045",
    categoryTag: "Kasus RI · Transisi Keterampilan",
    subtitleId:
      "Gelombang AI generatif dan otomasi pabrik mulai menggeser pekerjaan klerikal sekaligus menaikkan permintaan talenta terapan.",
    noteId:
      "Sektor keuangan, ritel digital, dan layanan pelanggan mengadopsi AI lebih cepat daripada kecepatan pembaruan kurikulum. Tanpa perluasan reskilling Kartu Prakerja/vokasi industri, kesenjangan upah berisiko melebar.",
    keyLessonId:
      "Reskilling aktif bagi pekerja klerikal menengah dan fokus AI sebagai alat bantu kerja (augmentation) menjaga pertumbuhan upah tetap merata.",
    defaultParams: {
      educationSpendingPctGdp: 4.1,
      learningQualityPisa: 405,
      stemVocationalSharePct: 32,
      aiAdoptionSpeedPctYr: 5.6,
      aiAugmentationRatioPct: 54,
      reskillingCoveragePct: 34,
      mincerReturnPct: 8.6,
      industryLinkMatchPct: 58,
      regionalDigitalGapPct: 32,
      newTaskReinstatementPct: 3.1,
    },
  },
  {
    id: "sg_skillsfuture",
    episode: "Singapura — SkillsFuture & Kurikulum STEM AI",
    shortLabel: "Singapura",
    periodLabel: "2020–2045",
    categoryTag: "Benchmark Global · Lifelong Reskilling",
    subtitleId:
      "Mutu dasar sangat tinggi dipadukan subsidi pelatihan ulang sepanjang hayat menjaga pengangguran teknologi tetap rendah.",
    noteId:
      "Singapura menggabungkan skor literasi-matematika tertinggi dunia dengan program kredit pelatihan ulang nasional (SkillsFuture) dan kemitraan erat politeknik–industri untuk mengimbangi kecepatan adopsi AI yang sangat tinggi.",
    keyLessonId:
      "Kecepatan adopsi AI tinggi tidak memicu lonjakan pengangguran apabila ditopang mutu dasar unggul dan cakupan reskilling di atas 65%.",
    defaultParams: {
      educationSpendingPctGdp: 4.8,
      learningQualityPisa: 548,
      stemVocationalSharePct: 56,
      aiAdoptionSpeedPctYr: 7.2,
      aiAugmentationRatioPct: 74,
      reskillingCoveragePct: 72,
      mincerReturnPct: 11.2,
      industryLinkMatchPct: 88,
      regionalDigitalGapPct: 7,
      newTaskReinstatementPct: 4.8,
    },
  },
  {
    id: "kr_high_tech",
    episode: "Korea Selatan — Pendidikan Tinggi & R&D Padat",
    shortLabel: "Korea Selatan",
    periodLabel: "2015–2045",
    categoryTag: "Benchmark Global · Inovasi STEM & R&D",
    subtitleId:
      "Kepadatan lulusan STEM dan investasi R&D menciptakan tugas-tugas baru berproduktivitas tinggi di tengah otomatisasi pabrik.",
    noteId:
      "Korea Selatan memiliki kepadatan robot industri tertinggi di dunia namun mampu menjaga penyerapan tenaga kerja melalui transisi massal ke rekayasa, semikonduktor, dan perangkat lunak.",
    keyLessonId:
      "Porsi lulusan STEM tinggi bersama laju penciptaan tugas baru (reinstatement) mengubah otomasi menjadi pendorong utama TFP.",
    defaultParams: {
      educationSpendingPctGdp: 5.4,
      learningQualityPisa: 522,
      stemVocationalSharePct: 58,
      aiAdoptionSpeedPctYr: 6.8,
      aiAugmentationRatioPct: 68,
      reskillingCoveragePct: 58,
      mincerReturnPct: 10.4,
      industryLinkMatchPct: 82,
      regionalDigitalGapPct: 11,
      newTaskReinstatementPct: 4.5,
    },
  },
  {
    id: "vn_foundational",
    episode: "Vietnam — Mutu Pendidikan Dasar & Manufaktur",
    shortLabel: "Vietnam",
    periodLabel: "2020–2045",
    categoryTag: "Benchmark Global · Efisiensi Biaya Belajar",
    subtitleId:
      "Belanja pendidikan setara negara berkembang namun menghasilkan performa belajar PISA yang kompetitif di Asia Tenggara.",
    noteId:
      "Vietnam membuktikan bahwa tata kelola guru, disiplin kurikulum dasar, dan ketelitian numerasi menghasilkan modal manusia kuat meski anggaran PDB masih moderat.",
    keyLessonId:
      "Kualitas pengajaran dasar yang merata menaikkan efisiensi belanja pendidikan secara signifikan sebelum memasuki fase ekonomi berbasis AI.",
    defaultParams: {
      educationSpendingPctGdp: 4.2,
      learningQualityPisa: 468,
      stemVocationalSharePct: 38,
      aiAdoptionSpeedPctYr: 4.2,
      aiAugmentationRatioPct: 56,
      reskillingCoveragePct: 38,
      mincerReturnPct: 8.8,
      industryLinkMatchPct: 66,
      regionalDigitalGapPct: 22,
      newTaskReinstatementPct: 2.9,
    },
  },
  {
    id: "oecd_polarization",
    episode: "AS & OECD — Polarisasi Upah & Otomasi Tugas",
    shortLabel: "AS / OECD",
    periodLabel: "2015–2045",
    categoryTag: "Benchmark Global · Polarisasi Acemoglu–Restrepo",
    subtitleId:
      "Adopsi otomasi cepat dengan porsi penggantian tugas tinggi melebarkan premi keterampilan tanpa reskilling merata.",
    noteId:
      "Studi Acemoglu & Restrepo menunjukkan ketika teknologi lebih banyak menggantikan pekerjaan rutin menengah (displacement) ketimbang menciptakan tugas baru bagi pekerja non-sarjana, premi keterampilan melebar dan upah riil pekerja rutin tertekan.",
    keyLessonId:
      "Tanpa reskilling memadai dan desain AI yang komplementer terhadap manusia, pertumbuhan TFP tetap dapat disertai polarisasi upah tajam.",
    defaultParams: {
      educationSpendingPctGdp: 5.8,
      learningQualityPisa: 492,
      stemVocationalSharePct: 40,
      aiAdoptionSpeedPctYr: 7.4,
      aiAugmentationRatioPct: 38,
      reskillingCoveragePct: 32,
      mincerReturnPct: 11.8,
      industryLinkMatchPct: 68,
      regionalDigitalGapPct: 24,
      newTaskReinstatementPct: 2.6,
    },
  },
];

export const DEFAULT_EDUCATION_PARAMS: EducationAiParams = {
  ...EDUCATION_CASE_STUDIES[0].defaultParams,
};

export const EDUCATION_PRESETS: EducationPreset[] = [
  {
    id: "ai_no_reskill",
    label: "AI Cepat Tanpa Reskilling",
    description: "Adopsi AI 7,5%/thn dengan fokus penggantian kerja dan reskilling 12%.",
    params: {
      aiAdoptionSpeedPctYr: 7.5,
      aiAugmentationRatioPct: 28,
      reskillingCoveragePct: 12,
      newTaskReinstatementPct: 1.5,
    },
  },
  {
    id: "pisa_vokasi_reform",
    label: "Reformasi PISA & Vokasi",
    description: "Dorong mutu belajar ke 470, link-and-match 78%, dan pangkas kesenjangan daerah.",
    params: {
      learningQualityPisa: 470,
      stemVocationalSharePct: 44,
      industryLinkMatchPct: 78,
      regionalDigitalGapPct: 18,
    },
  },
  {
    id: "emas_2045_inclusive",
    label: "AI Inklusif Indonesia 2045",
    description: "Belanja 5,2% PDB, mutu 495, augmentation 72%, dan reskilling 62%.",
    params: {
      educationSpendingPctGdp: 5.2,
      learningQualityPisa: 495,
      stemVocationalSharePct: 48,
      aiAdoptionSpeedPctYr: 6.0,
      aiAugmentationRatioPct: 72,
      reskillingCoveragePct: 62,
      industryLinkMatchPct: 82,
      regionalDigitalGapPct: 14,
      newTaskReinstatementPct: 4.4,
    },
  },
  {
    id: "routine_stagnation",
    label: "Stagnasi Mutu & Ketimpangan",
    description: "Mutu belajar rendah (355), akses daerah timpang 52%, link industri 28%.",
    params: {
      learningQualityPisa: 355,
      stemVocationalSharePct: 18,
      industryLinkMatchPct: 28,
      regionalDigitalGapPct: 52,
      reskillingCoveragePct: 15,
    },
  },
];

export function runEducationAiSimulation(
  params: EducationAiParams
): EducationAiResult {
  const spend = clamp(params.educationSpendingPctGdp, 1.5, 8.0);
  const pisa = clamp(params.learningQualityPisa, 320, 580);
  const stemShare = clamp(params.stemVocationalSharePct / 100, 0.08, 0.75);
  const aiSpeed = clamp(params.aiAdoptionSpeedPctYr / 100, 0.002, 0.12);
  const aiAug = clamp(params.aiAugmentationRatioPct / 100, 0.1, 0.9);
  const reskill = clamp(params.reskillingCoveragePct / 100, 0.02, 0.9);
  const mincer = clamp(params.mincerReturnPct / 100, 0.03, 0.16);
  const linkMatch = clamp(params.industryLinkMatchPct / 100, 0.1, 0.98);
  const digitalGap = clamp(params.regionalDigitalGapPct / 100, 0.02, 0.7);
  const newTaskRate = clamp(params.newTaskReinstatementPct / 100, 0.002, 0.08);

  // Hanushek-Woessmann learning quality multiplier (0.25 at PISA 320 -> 1.35 at PISA 560)
  const qualityFactor = clamp(0.25 + ((pisa - 320) / 240) * 1.1, 0.25, 1.45);
  const equityFactor = 1 - 0.32 * digitalGap;

  // Annual quality-adjusted human capital accumulation rate
  const annualHcRate =
    (0.006 +
      0.0052 * spend * qualityFactor +
      0.085 * mincer * qualityFactor * (0.65 + 0.35 * linkMatch) +
      0.011 * stemShare +
      0.012 * reskill) *
    equityFactor;

  const timeline: EducationYearPoint[] = [];
  let hcIdx = 100;
  let wageIdx = 100;
  let automatedShare = 12.0;
  let newTaskShare = 6.0;
  let unempPct = 5.1;

  let sumTfp = 0;
  let peakStructuralUnempPct = unempPct;

  for (let t = 0; t <= END_YEAR - START_YEAR; t++) {
    const year = START_YEAR + t;

    // Task displacement vs reinstatement (Acemoglu & Restrepo)
    // Pure displacement weakens as AI augmentation & reskilling increase
    const displacementIntensity =
      aiSpeed * 100 * (1.12 - 0.68 * aiAug) * (1.05 - 0.48 * reskill) * (1.05 - 0.28 * stemShare);

    const reinstatementIntensity =
      newTaskRate * 100 * (0.55 + 0.65 * qualityFactor) +
      aiSpeed * 100 * aiAug * (0.28 + 0.45 * stemShare) * (0.6 + 0.4 * linkMatch);

    if (t > 0) {
      hcIdx = hcIdx * (1 + annualHcRate * Math.pow(0.992, t * 0.5));
      automatedShare = clamp(
        automatedShare + displacementIntensity * 0.65 * (1 - automatedShare / 75),
        10,
        68
      );
      newTaskShare = clamp(
        newTaskShare + reinstatementIntensity * 0.62 * (1 - newTaskShare / 62),
        5,
        56
      );
    }

    // TFP growth driven by human capital deepening, AI augmentation, and new task creation
    const tfpGrowthPct = round2(
      clamp(
        0.55 +
          annualHcRate * 32 +
          aiSpeed * 100 * (0.14 + 0.34 * aiAug) * qualityFactor +
          reinstatementIntensity * 0.16 -
          digitalGap * 0.55,
        0.4,
        5.8
      )
    );
    sumTfp += tfpGrowthPct;

    // Structural mismatch unemployment rises when displacement > reinstatement + reskilling absorption
    const mismatchPressure =
      Math.max(0, displacementIntensity - reinstatementIntensity * 0.85) * 0.42 -
      reskill * 2.1 -
      linkMatch * 1.45 -
      qualityFactor * 0.75 +
      digitalGap * 1.6;

    unempPct = clamp(5.0 + mismatchPressure * (1 - Math.exp(-0.22 * (t + 1))), 2.4, 15.5);
    peakStructuralUnempPct = Math.max(peakStructuralUnempPct, unempPct);

    if (t > 0) {
      const realWageGain =
        (tfpGrowthPct / 100) * 0.72 +
        annualHcRate * 0.48 -
        Math.max(0, displacementIntensity - reinstatementIntensity) * 0.0025;
      wageIdx = wageIdx * (1 + Math.max(-0.008, realWageGain));
    }

    timeline.push({
      year,
      humanCapitalIdx: round1(hcIdx),
      tfpGrowthPct,
      avgRealWageIdx: round1(wageIdx),
      automatedTaskSharePct: round1(automatedShare),
      newTaskSharePct: round1(newTaskShare),
      structuralUnempPct: round2(unempPct),
    });
  }

  const last = timeline[timeline.length - 1];
  const humanCapital2045Idx = last.humanCapitalIdx;
  const avgTfpGrowthPct = round2(sumTfp / timeline.length);
  const realWage2045Idx = last.avgRealWageIdx;
  const endingStructuralUnempPct = last.structuralUnempPct;
  const automatedTask2045Pct = last.automatedTaskSharePct;
  const newTask2045Pct = last.newTaskSharePct;

  // 4 Skill Groups Breakdown (Acemoglu-Restrepo heterogeneous effects)
  const netAiForce = aiSpeed * 100 * (1 - 0.5 * aiAug);
  const skillGroups: SkillGroupImpact[] = [
    {
      group: "Pekerja Rutin & Dasar",
      shortGroup: "Rutin Dasar",
      workforceSharePct: round1(clamp(44 - stemShare * 28 - reskill * 8, 12, 52)),
      automationRiskPct: round1(clamp(28 + netAiForce * 4.5 - reskill * 16, 12, 82)),
      realWageGrowth2045Pct: round1(
        clamp(
          (realWage2045Idx - 100) * 0.68 + reskill * 38 + aiAug * 14 - netAiForce * 4.8 - digitalGap * 18,
          -24,
          190
        )
      ),
      employmentShiftPct: round1(
        clamp(-netAiForce * 2.4 + reskill * 12 + newTaskRate * 140 - 4, -26, 18)
      ),
    },
    {
      group: "Klerikal & Jasa Menengah",
      shortGroup: "Klerikal",
      workforceSharePct: round1(clamp(26 - reskill * 4, 15, 32)),
      automationRiskPct: round1(clamp(32 + aiSpeed * 100 * (1 - 0.6 * aiAug) * 5.2 - reskill * 18, 14, 86)),
      realWageGrowth2045Pct: round1(
        clamp(
          (realWage2045Idx - 100) * 0.78 + aiAug * 24 + reskill * 26 - aiSpeed * 100 * (1 - 0.55 * aiAug) * 3.8,
          -20,
          195
        )
      ),
      employmentShiftPct: round1(
        clamp(-aiSpeed * 100 * (1 - aiAug) * 3.2 + reskill * 16 + linkMatch * 6 - 3, -28, 22)
      ),
    },
    {
      group: "Vokasi & Teknisi Industri",
      shortGroup: "Vokasi",
      workforceSharePct: round1(clamp(18 + stemShare * 14 + linkMatch * 5, 16, 36)),
      automationRiskPct: round1(clamp(16 + netAiForce * 2.2 - linkMatch * 8, 8, 48)),
      realWageGrowth2045Pct: round1(
        clamp(
          (realWage2045Idx - 100) * 0.98 + linkMatch * 22 + aiAug * 16 + qualityFactor * 8,
          6,
          210
        )
      ),
      employmentShiftPct: round1(
        clamp(4 + linkMatch * 16 + stemShare * 14 + reskill * 8 - netAiForce * 0.8, -4, 38)
      ),
    },
    {
      group: "Kognitif Tinggi & STEM",
      shortGroup: "STEM/Kognitif",
      workforceSharePct: round1(clamp(12 + stemShare * 18 + qualityFactor * 6, 12, 42)),
      automationRiskPct: round1(clamp(9 + aiSpeed * 100 * (1 - aiAug) * 1.1, 5, 28)),
      realWageGrowth2045Pct: round1(
        clamp(
          (realWage2045Idx - 100) * 1.06 + mincer * 290 + newTaskRate * 230 + aiAug * 10 - stemShare * 36 - reskill * 22,
          14,
          240
        )
      ),
      employmentShiftPct: round1(
        clamp(8 + stemShare * 26 + newTaskRate * 220 + aiAug * 12, 6, 52)
      ),
    },
  ];

  // Skill Premium Ratio (High-Skill Wage Index / Routine Basic Wage Index)
  const highWageIdx = 100 + skillGroups[3].realWageGrowth2045Pct;
  const lowWageIdx = Math.max(55, 100 + skillGroups[0].realWageGrowth2045Pct);
  const skillPremiumRatio = round2(clamp(highWageIdx / lowWageIdx, 1.05, 3.6));

  // Education Spending Efficiency Score (0-100): HC & TFP yield per % GDP spent
  const yieldPerPct =
    ((humanCapital2045Idx - 100) * 0.65 + avgTfpGrowthPct * 12) / Math.max(1.8, spend);
  const spendingEfficiencyScore = round1(
    clamp(18 + yieldPerPct * 3.1 + qualityFactor * 14 - digitalGap * 18, 12, 96)
  );

  // Inclusive AI Growth Score (0-100)
  const hcComponent = clamp((humanCapital2045Idx - 100) * 0.55, 0, 34);
  const tfpComponent = clamp(avgTfpGrowthPct * 7.5, 0, 28);
  const equityComponent = clamp(24 - (skillPremiumRatio - 1.3) * 12 + reskill * 14, 0, 24);
  const laborComponent = clamp(18 - (endingStructuralUnempPct - 3.5) * 2.2, 0, 14);
  const inclusiveGrowthScore = round1(
    clamp(hcComponent + tfpComponent + equityComponent + laborComponent, 10, 98)
  );

  let status: HumanCapitalStatus;
  if (inclusiveGrowthScore >= 72 && endingStructuralUnempPct <= 5.2 && skillPremiumRatio <= 1.85) {
    status = "Ekspansi Inklusif Berbasis AI";
  } else if (skillPremiumRatio >= 2.05 || (avgTfpGrowthPct >= 2.4 && endingStructuralUnempPct >= 6.4)) {
    status = "Polarisasi Keterampilan";
  } else if (humanCapital2045Idx < 138 || endingStructuralUnempPct >= 6.8) {
    status = "Jebakan Otomasi & Mutu Rendah";
  } else {
    status = "Transformasi Berimbang";
  }

  const narrativeId =
    status === "Ekspansi Inklusif Berbasis AI"
      ? `Mutu belajar tinggi (PISA ${params.learningQualityPisa}) dan cakupan reskilling ${params.reskillingCoveragePct}% memampukan pekerja mengimbangi adopsi AI (${params.aiAdoptionSpeedPctYr}%/thn), mendongkrak TFP rata-rata ke ${avgTfpGrowthPct.toFixed(2)}% dan menjaga pengangguran struktural rendah di ${endingStructuralUnempPct.toFixed(1)}%.`
      : status === "Polarisasi Keterampilan"
      ? `Adopsi AI menghasilkan TFP ${avgTfpGrowthPct.toFixed(2)}%/thn tetapi mendorong rasio premi keterampilan melebar ke ${skillPremiumRatio.toFixed(2)}x. Pekerja klerikal dan rutin tertekan apabila cakupan reskilling (${params.reskillingCoveragePct}%) tidak ditingkatkan.`
      : status === "Jebakan Otomasi & Mutu Rendah"
      ? `Mutu belajar (PISA ${params.learningQualityPisa}) dan kesenjangan akses daerah (${params.regionalDigitalGapPct}%) membatasi akumulasi modal manusia (indeks ${humanCapital2045Idx.toFixed(1)} pada 2045) serta mendorong pengangguran penyesuaian keterampilan ke ${endingStructuralUnempPct.toFixed(1)}%.`
      : `Modal manusia tumbuh menuju indeks ${humanCapital2045Idx.toFixed(1)} pada 2045 dengan TFP rata-rata ${avgTfpGrowthPct.toFixed(2)}%/thn dan efisiensi belanja ${spendingEfficiencyScore.toFixed(1)}/100.`;

  return {
    humanCapital2045Idx,
    avgTfpGrowthPct,
    realWage2045Idx,
    peakStructuralUnempPct: round2(peakStructuralUnempPct),
    endingStructuralUnempPct,
    automatedTask2045Pct,
    newTask2045Pct,
    skillPremiumRatio,
    spendingEfficiencyScore,
    inclusiveGrowthScore,
    status,
    timeline,
    skillGroups,
    narrativeId,
  };
}

/** 2D Sweep 1: AI Adoption Speed (%/yr) × Learning Quality (PISA) */
export function buildAiQualitySweep(params: EducationAiParams): AiQualityCell[] {
  const speeds = [1.5, 2.8, 4.2, 5.6, 7.0, 8.4];
  const pisas = [350, 390, 430, 470, 510, 550];
  const cells: AiQualityCell[] = [];

  for (const aiAdoptionSpeedPctYr of speeds) {
    for (const learningQualityPisa of pisas) {
      const res = runEducationAiSimulation({
        ...params,
        aiAdoptionSpeedPctYr,
        learningQualityPisa,
      });
      cells.push({
        aiAdoptionSpeedPctYr,
        learningQualityPisa,
        humanCapital2045Idx: res.humanCapital2045Idx,
        avgTfpGrowthPct: res.avgTfpGrowthPct,
      });
    }
  }
  return cells;
}

/** 2D Sweep 2: STEM/Vocational Share (%) × Reskilling Coverage (%) */
export function buildStemReskillSweep(
  params: EducationAiParams
): StemReskillCell[] {
  const stems = [15, 24, 33, 42, 52, 62];
  const reskills = [10, 22, 35, 48, 62, 76];
  const cells: StemReskillCell[] = [];

  for (const stemVocationalSharePct of stems) {
    for (const reskillingCoveragePct of reskills) {
      const res = runEducationAiSimulation({
        ...params,
        stemVocationalSharePct,
        reskillingCoveragePct,
      });
      cells.push({
        stemVocationalSharePct,
        reskillingCoveragePct,
        endingStructuralUnempPct: res.endingStructuralUnempPct,
        skillPremiumRatio: res.skillPremiumRatio,
      });
    }
  }
  return cells;
}

/** 1D Sweep 3: Learning Quality (PISA 350–550) vs Spending Efficiency & TFP */
export function buildQualitySpendingSweep(
  params: EducationAiParams
): QualitySpendingSweepPoint[] {
  const pisas = [350, 380, 410, 440, 470, 500, 530, 555];
  return pisas.map((learningQualityPisa) => {
    const res = runEducationAiSimulation({
      ...params,
      learningQualityPisa,
    });
    return {
      learningQualityPisa,
      humanCapital2045Idx: res.humanCapital2045Idx,
      avgTfpGrowthPct: res.avgTfpGrowthPct,
      spendingEfficiencyScore: res.spendingEfficiencyScore,
    };
  });
}

// LocalStorage Persistence Helpers (max 6 scenarios)
function isValidScenario(item: unknown): item is SavedEducationScenario {
  if (!item || typeof item !== "object") return false;
  const x = item as Record<string, unknown>;
  return (
    typeof x.id === "string" &&
    typeof x.name === "string" &&
    typeof x.caseId === "string" &&
    x.params !== null &&
    typeof x.params === "object" &&
    typeof x.humanCapital2045Idx === "number" &&
    typeof x.avgTfpGrowthPct === "number"
  );
}

export function loadSavedEducationScenarios(): SavedEducationScenario[] {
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

export function saveEducationScenario(
  name: string,
  cs: EducationCaseStudy,
  params: EducationAiParams,
  result: EducationAiResult
): SavedEducationScenario[] {
  const existing = loadSavedEducationScenarios();
  const entry: SavedEducationScenario = {
    id: `ed_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: name.trim(),
    createdAt: new Date().toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }),
    caseId: cs.id,
    episodeLabel: cs.shortLabel,
    params: { ...params },
    humanCapital2045Idx: result.humanCapital2045Idx,
    avgTfpGrowthPct: result.avgTfpGrowthPct,
    skillPremiumRatio: result.skillPremiumRatio,
    endingStructuralUnempPct: result.endingStructuralUnempPct,
    status: result.status,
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

export function deleteEducationScenario(id: string): SavedEducationScenario[] {
  const next = loadSavedEducationScenarios().filter((s) => s.id !== id);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }
  return next;
}

export function clearEducationScenarios(): SavedEducationScenario[] {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  }
  return [];
}
