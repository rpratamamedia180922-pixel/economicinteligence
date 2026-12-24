export type EnergyPolicyStatus =
  | "Seimbang & Pro-Miskin"
  | "Transisi Berbiaya"
  | "Beban Fiskal Tinggi"
  | "Stres Harga & Inflasi";

export interface EnergySubsidyParams {
  /** Global crude oil / ICP benchmark price (USD/barrel, 45–140) */
  icpOilPriceUsd: number;
  /** Exchange rate depreciation pressure relative to baseline (%, -10 to +30) */
  fxDepreciationPct: number;
  /** Retail fuel subsidy reduction / pass-through reform (0–100%) */
  subsidyCutPct: number;
  /** Share of gross fiscal savings recycled to targeted cash transfers BLT (0–80%) */
  bltRecyclingSharePct: number;
  /** Targeting accuracy of BLT database (DTKS) reaching Q1–Q2 (30–95%) */
  bltTargetingAccuracyPct: number;
  /** Share of fiscal savings allocated to clean grid, solar, & public transit (0–60%) */
  cleanGridReallocationPct: number;
  /** CPI cost-push pass-through from fuel adjustment (0.15–0.85) */
  cpiPassThrough: number;
  /** Price elasticity of fuel demand (0.10–0.65) */
  fuelDemandElasticity: number;
  /** Regulated electricity tariff subsidy (% of cost gap, 0–50%) */
  electricitySubsidyPct: number;
  /** Annual clean energy / battery capex cost decline (%/yr, 1–8%) */
  cleanTechLearningPct: number;
}

export interface EnergyCaseStudy {
  id: string;
  episode: string;
  shortLabel: string;
  periodLabel: string;
  categoryTag: string;
  subtitleId: string;
  noteId: string;
  keyLessonId: string;
  defaultParams: EnergySubsidyParams;
}

export interface QuintileIncidencePoint {
  quintile: string;
  label: string;
  statusQuoBenefitPctIncome: number;
  priceShockLossPctIncome: number;
  bltTransferGainPctIncome: number;
  netReformWelfarePctIncome: number;
}

export interface EnergyTransitionYearPoint {
  year: number;
  subsidyBurdenPctGdp: number;
  netFiscalSavingPctGdp: number;
  cpiInflationAddPct: number;
  cleanGridSharePct: number;
  carbonIntensityIdx: number;
}

export interface EnergySubsidyResult {
  baselineSubsidyPctGdp: number;
  reformedSubsidyPctGdp: number;
  grossFiscalSavingPctGdp: number;
  bltOutlayPctGdp: number;
  cleanInvestPctGdp: number;
  netFiscalSavingPctGdp: number;
  /** Sensitivity per +$10/bbl oil price increase under current subsidy cut (% GDP) */
  icpSensitivityPer10UsdPctGdp: number;
  /** Net welfare impact on bottom 40% (Q1–Q2 average % income) */
  bottom40NetWelfarePct: number;
  /** Net welfare impact on top 20% (Q5 % income) */
  top20NetWelfarePct: number;
  peakCpiInflationAddPct: number;
  cleanGrid2040Pct: number;
  trilemmaScore: number;
  policyStatus: EnergyPolicyStatus;
  quintiles: QuintileIncidencePoint[];
  timeline: EnergyTransitionYearPoint[];
  narrativeId: string;
}

export interface IcpCutCell {
  icpOilPriceUsd: number;
  subsidyCutPct: number;
  reformedSubsidyPctGdp: number;
  peakCpiInflationAddPct: number;
}

export interface BltTargetingCell {
  bltRecyclingSharePct: number;
  bltTargetingAccuracyPct: number;
  bottom40NetWelfarePct: number;
  netFiscalSavingPctGdp: number;
}

export interface CleanReallocSweepPoint {
  cleanGridReallocationPct: number;
  cleanGrid2040Pct: number;
  trilemmaScore: number;
  netFiscalSavingPctGdp: number;
  carbonIntensity2040Idx: number;
}

export interface EnergyPreset {
  id: string;
  label: string;
  description: string;
  params: Partial<EnergySubsidyParams>;
}

export interface SavedEnergyScenario {
  id: string;
  name: string;
  createdAt: string;
  caseId: string;
  episodeLabel: string;
  params: EnergySubsidyParams;
  reformedSubsidyPctGdp: number;
  netFiscalSavingPctGdp: number;
  bottom40NetWelfarePct: number;
  cleanGrid2040Pct: number;
  policyStatus: EnergyPolicyStatus;
}

const STORAGE_KEY = "ei_energy_subsidy_scenarios_v1";
const MAX_SAVED_SCENARIOS = 6;
const START_YEAR = 2025;
const END_YEAR = 2040;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

function round2(v: number): number {
  return Math.round(v * 100) / 100;
}

export const ENERGY_CASE_STUDIES: EnergyCaseStudy[] = [
  {
    id: "id_bbm_blt",
    episode: "Indonesia — Reformasi Subsidi BBM & BLT",
    shortLabel: "RI BBM & BLT",
    periodLabel: "2005 / 2014 / 2022",
    categoryTag: "Kasus RI · Kompensasi Tunai",
    subtitleId:
      "Penyesuaian harga Pertalite/Solar di tengah lonjakan ICP disertai bantalan BLT untuk 40% terbawah.",
    noteId:
      "Pengalaman Indonesia pada 2005, 2014, dan 2022 menunjukkan bahwa subsidi BBM secara langsung lebih banyak dinikmati pemilik kendaraan di kuintil atas (Q4–Q5). Mengalihkan sebagian penghematan ke BLT melindungi daya beli kelompok Q1–Q2 sekaligus menyisakan ruang fiskal.",
    keyLessonId:
      "Menggabungkan penyesuaian harga BBM bertahap dengan BLT berakurasi tinggi mengubah kebijakan penghematan APBN menjadi progresif.",
    defaultParams: {
      icpOilPriceUsd: 82,
      fxDepreciationPct: 5,
      subsidyCutPct: 55,
      bltRecyclingSharePct: 35,
      bltTargetingAccuracyPct: 76,
      cleanGridReallocationPct: 22,
      cpiPassThrough: 0.45,
      fuelDemandElasticity: 0.28,
      electricitySubsidyPct: 18,
      cleanTechLearningPct: 4.5,
    },
  },
  {
    id: "id_jetp_grid",
    episode: "Indonesia — Transisi Ketenagalistrikan & JETP",
    shortLabel: "RI Listrik JETP",
    periodLabel: "2024–2040",
    categoryTag: "Kasus RI · Dekarbonisasi Jaringan",
    subtitleId:
      "Menggeser subsidi energi fosil dan beban kontrak PLTU menuju ekspansi surya, panas bumi, dan jaringan pintar.",
    noteId:
      "Tantangan utama PLN adalah kelebihan kapasitas batu bara di Jawa–Bali dan beban subsidi tarif. Realokasi belanja ke jaringan transmisi antarpulau serta pensiun dini PLTU mempercepat bauran EBT menuju 2040.",
    keyLessonId:
      "Realokasi penghematan subsidi energi ke modal infrastruktur EBT menurunkan intensitas karbon tanpa mengorbankan keandalan pasokan.",
    defaultParams: {
      icpOilPriceUsd: 78,
      fxDepreciationPct: 3,
      subsidyCutPct: 70,
      bltRecyclingSharePct: 25,
      bltTargetingAccuracyPct: 80,
      cleanGridReallocationPct: 48,
      cpiPassThrough: 0.38,
      fuelDemandElasticity: 0.35,
      electricitySubsidyPct: 12,
      cleanTechLearningPct: 6.2,
    },
  },
  {
    id: "in_dbtl_lpg",
    episode: "India — Transfer Langsung LPG (DBTL / PAHAL)",
    shortLabel: "India DBTL",
    periodLabel: "2014–2025",
    categoryTag: "Benchmark Global · Digital Targeting",
    subtitleId:
      "Menghapus harga ganda dengan mentransfer subsidi LPG langsung ke rekening bank berbasis ID biometrik.",
    noteId:
      "India berhasil memangkas kebocoran distribusi LPG komersial dengan menjual tabung pada harga pasar dan mengirimkan subsidi langsung ke rekening rumah tangga terverifikasi (Aadhaar).",
    keyLessonId:
      "Akurasi penargetan berbasis identitas digital menekan kebocoran subsidi ke kuintil kaya dan pasar gelap hingga lebih dari seperempat.",
    defaultParams: {
      icpOilPriceUsd: 80,
      fxDepreciationPct: 4,
      subsidyCutPct: 80,
      bltRecyclingSharePct: 42,
      bltTargetingAccuracyPct: 88,
      cleanGridReallocationPct: 24,
      cpiPassThrough: 0.42,
      fuelDemandElasticity: 0.30,
      electricitySubsidyPct: 15,
      cleanTechLearningPct: 5.5,
    },
  },
  {
    id: "eg_reform_2014",
    episode: "Mesir — Pemangkasan Subsidi Energi & Kurs (2014–2024)",
    shortLabel: "Mesir",
    periodLabel: "2014–2024",
    categoryTag: "Benchmark Global · Konsolidasi Fiskal",
    subtitleId:
      "Pemangkasan subsidi energi dari >6% PDB di tengah depresiasi mata uang tajam dan tekanan inflasi.",
    noteId:
      "Saat cadangan fiskal menipis dan kurs melemah tajam, penyesuaian harga BBM harus dilakukan dalam skala besar. Namun tanpa jaringan BLT yang memadai di awal, lonjakan inflasi IHK menekan kelompok menengah-bawah.",
    keyLessonId:
      "Menunda reformasi hingga kurs melemah memperbesar lonjakan inflasi; kompensasi sosial yang kuat wajib menyertai sejak hari pertama.",
    defaultParams: {
      icpOilPriceUsd: 86,
      fxDepreciationPct: 22,
      subsidyCutPct: 85,
      bltRecyclingSharePct: 18,
      bltTargetingAccuracyPct: 58,
      cleanGridReallocationPct: 12,
      cpiPassThrough: 0.65,
      fuelDemandElasticity: 0.22,
      electricitySubsidyPct: 14,
      cleanTechLearningPct: 4.0,
    },
  },
  {
    id: "cn_vn_electrification",
    episode: "Tiongkok & Vietnam — Elektrifikasi & Surya Cepat",
    shortLabel: "Tiongkok / VN",
    periodLabel: "2018–2030",
    categoryTag: "Benchmark Global · Elektrifikasi Transportasi",
    subtitleId:
      "Penetrasi kendaraan listrik dan surya berbiaya rendah memotong sensitivitas ekonomi terhadap harga minyak.",
    noteId:
      "Investasi agresif pada pembangkit surya, jaringan transmisi, dan kendaraan listrik (EV) meningkatkan elastisitas substitusi menjauhi BBM impor, meredam dampak guncangan ICP pada neraca dagang.",
    keyLessonId:
      "Elektrifikasi transportasi dan biaya EBT yang turun cepat menciptakan ketahanan struktural jangka panjang terhadap volatilitas minyak dunia.",
    defaultParams: {
      icpOilPriceUsd: 84,
      fxDepreciationPct: 1,
      subsidyCutPct: 75,
      bltRecyclingSharePct: 20,
      bltTargetingAccuracyPct: 78,
      cleanGridReallocationPct: 54,
      cpiPassThrough: 0.30,
      fuelDemandElasticity: 0.55,
      electricitySubsidyPct: 8,
      cleanTechLearningPct: 7.2,
    },
  },
  {
    id: "eu_energy_crisis",
    episode: "Uni Eropa — Krisis Gas & Intervensi Darurat (2022)",
    shortLabel: "Krisis Gas EU",
    periodLabel: "2022–2025",
    categoryTag: "Benchmark Global · Kejutan Pasokan",
    subtitleId:
      "Lonjakan harga energi global memaksa intervensi batas harga sementara sambil mempercepat REPowerEU.",
    noteId:
      "Ketika harga gas dan minyak melesat ekstrem, negara Eropa memperkenalkan batas tarif darurat sementara namun mempercepat investasi energi terbarukan demi memutus ketergantungan impor jangka panjang.",
    keyLessonId:
      "Menahan harga penuh saat kejutan harga ekstrem sangat mahal bagi APBN; strategi jangka panjang tetap bertumpu pada efisiensi dan EBT.",
    defaultParams: {
      icpOilPriceUsd: 122,
      fxDepreciationPct: 6,
      subsidyCutPct: 35,
      bltRecyclingSharePct: 28,
      bltTargetingAccuracyPct: 82,
      cleanGridReallocationPct: 36,
      cpiPassThrough: 0.50,
      fuelDemandElasticity: 0.42,
      electricitySubsidyPct: 26,
      cleanTechLearningPct: 6.0,
    },
  },
];

export const DEFAULT_ENERGY_PARAMS: EnergySubsidyParams = {
  ...ENERGY_CASE_STUDIES[0].defaultParams,
};

export const ENERGY_PRESETS: EnergyPreset[] = [
  {
    id: "status_quo_subsidy",
    label: "Tahan Harga BBM (Status Quo)",
    description: "Pemangkasan subsidi 0% saat harga minyak tinggi membebani APBN.",
    params: {
      subsidyCutPct: 0,
      bltRecyclingSharePct: 0,
      cleanGridReallocationPct: 5,
      electricitySubsidyPct: 30,
    },
  },
  {
    id: "pro_poor_blt",
    label: "Reformasi + BLT Akurat",
    description: "Pangkas subsidi 75%, alihkan 45% ke BLT dengan akurasi 88%.",
    params: {
      subsidyCutPct: 75,
      bltRecyclingSharePct: 45,
      bltTargetingAccuracyPct: 88,
      cleanGridReallocationPct: 25,
    },
  },
  {
    id: "oil_shock_120",
    label: "Kejutan ICP $120 & Kurs +15%",
    description: "Uji ketahanan APBN dan inflasi saat minyak dunia melonjak.",
    params: {
      icpOilPriceUsd: 120,
      fxDepreciationPct: 15,
      cpiPassThrough: 0.55,
    },
  },
  {
    id: "green_grid_push",
    label: "Akselerasi Transisi EBT",
    description: "Realokasi 55% penghematan ke jaringan listrik bersih & EV.",
    params: {
      subsidyCutPct: 85,
      bltRecyclingSharePct: 25,
      cleanGridReallocationPct: 55,
      cleanTechLearningPct: 7.0,
    },
  },
];

export function runEnergySubsidySimulation(
  params: EnergySubsidyParams
): EnergySubsidyResult {
  const icp = clamp(params.icpOilPriceUsd, 40, 150);
  const fx = clamp(params.fxDepreciationPct / 100, -0.15, 0.45);
  const cut = clamp(params.subsidyCutPct / 100, 0, 1);
  const bltShare = clamp(params.bltRecyclingSharePct / 100, 0, 0.85);
  const accuracy = clamp(params.bltTargetingAccuracyPct / 100, 0.25, 0.98);
  const gridShare = clamp(params.cleanGridReallocationPct / 100, 0, 0.65);
  const passThrough = clamp(params.cpiPassThrough, 0.1, 0.95);
  const elast = clamp(params.fuelDemandElasticity, 0.08, 0.75);
  const elecSub = clamp(params.electricitySubsidyPct / 100, 0, 0.6);
  const techLearn = clamp(params.cleanTechLearningPct / 100, 0.01, 0.1);

  // Effective landed economic cost relative to a $52/bbl subsidized anchor
  const landedPriceUsd = icp * (1 + fx);
  const priceGapFrac = Math.max(0.05, (landedPriceUsd - 42) / 50);

  // Baseline un-reformed subsidy burden (% GDP): fuel + electricity subsidy
  const baselineFuelSubsidyPctGdp = clamp(0.75 + 1.45 * priceGapFrac, 0.6, 7.2);
  const baselineElecSubsidyPctGdp = clamp(0.25 + 1.65 * elecSub * (0.7 + 0.3 * priceGapFrac), 0.15, 2.2);
  const baselineSubsidyPctGdp = round2(baselineFuelSubsidyPctGdp + baselineElecSubsidyPctGdp);

  // Fuel demand shrinks modestly as retail prices rise with elasticity
  const priceIncreasePct = cut * priceGapFrac * 42;
  const demandResponse = clamp(1 - elast * (priceIncreasePct / 100) * 0.75, 0.62, 1.0);

  const reformedFuelSubsidyPctGdp = baselineFuelSubsidyPctGdp * (1 - cut) * demandResponse;
  const reformedSubsidyPctGdp = round2(reformedFuelSubsidyPctGdp + baselineElecSubsidyPctGdp);

  const grossFiscalSavingPctGdp = round2(
    Math.max(0, baselineSubsidyPctGdp - reformedSubsidyPctGdp)
  );

  // Ensure combined recycling weights don't exceed 100% of savings proportionally if >1
  const totalAlloc = bltShare + gridShare;
  const normBlt = totalAlloc > 1 ? bltShare / totalAlloc : bltShare;
  const normGrid = totalAlloc > 1 ? gridShare / totalAlloc : gridShare;

  const bltOutlayPctGdp = round2(grossFiscalSavingPctGdp * normBlt);
  const cleanInvestPctGdp = round2(grossFiscalSavingPctGdp * normGrid);
  const netFiscalSavingPctGdp = round2(
    grossFiscalSavingPctGdp - bltOutlayPctGdp - cleanInvestPctGdp
  );

  // Fiscal sensitivity to +$10/bbl oil shock under active policy
  const icpSensitivityPer10UsdPctGdp = round2(
    ((10 * (1 + fx)) / 50) * 1.45 * (1 - cut) * demandResponse +
      ((10 * (1 + fx)) / 50) * 0.45 * elecSub
  );

  // Short-run CPI inflation shock from retail fuel pass-through
  const peakCpiInflationAddPct = round2(
    clamp(cut * priceGapFrac * passThrough * 6.4 * (1 - 0.18 * elast), 0, 12.5)
  );

  // 5-Quintile Household Incidence (Q1 poorest -> Q5 richest)
  // Empirical fuel subsidy capture weights strongly favor upper quintiles: Q1 ~6%, Q2 ~12%, Q3 ~19%, Q4 ~27%, Q5 ~36%
  const fuelCaptureShares = [0.06, 0.12, 0.19, 0.27, 0.36];
  // Income shares across quintiles: Q1 ~7%, Q2 ~12%, Q3 ~17%, Q4 ~24%, Q5 ~40%
  const incomeShares = [0.07, 0.12, 0.17, 0.24, 0.40];
  // Indirect food/transit inflation exposure hits poorer budgets harder as % of income
  const indirectInflationExposure = [1.35, 1.15, 0.95, 0.80, 0.65];

  // BLT targeting distribution across Q1..Q5:
  // High accuracy directs transfers heavily to Q1 & Q2; low accuracy leaks to Q3-Q5
  const rawBltWeights = [
    0.46 * accuracy + 0.14 * (1 - accuracy),
    0.34 * accuracy + 0.18 * (1 - accuracy),
    0.14 * accuracy + 0.24 * (1 - accuracy),
    0.05 * accuracy + 0.24 * (1 - accuracy),
    0.01 * accuracy + 0.20 * (1 - accuracy),
  ];
  const bltWeightSum = rawBltWeights.reduce((a, b) => a + b, 0);
  const bltWeights = rawBltWeights.map((w) => w / bltWeightSum);

  const quintiles: QuintileIncidencePoint[] = [
    "Q1 (20% Termiskin)",
    "Q2 (Menengah Bawah)",
    "Q3 (Menengah)",
    "Q4 (Menengah Atas)",
    "Q5 (20% Terkaya)",
  ].map((label, idx) => {
    const incScale = 1.65 / incomeShares[idx]; // maps % GDP subsidy/transfer into % household income
    const statusQuoBenefitPctIncome = round2(
      baselineFuelSubsidyPctGdp * fuelCaptureShares[idx] * incScale
    );
    const directLoss =
      (baselineFuelSubsidyPctGdp - reformedFuelSubsidyPctGdp) *
      fuelCaptureShares[idx] *
      incScale;
    const indirectLoss =
      peakCpiInflationAddPct * 0.42 * indirectInflationExposure[idx];
    const priceShockLossPctIncome = round2(directLoss + indirectLoss);

    const bltTransferGainPctIncome = round2(
      bltOutlayPctGdp * bltWeights[idx] * incScale
    );
    const netReformWelfarePctIncome = round2(
      bltTransferGainPctIncome - priceShockLossPctIncome
    );

    return {
      quintile: `Q${idx + 1}`,
      label,
      statusQuoBenefitPctIncome,
      priceShockLossPctIncome,
      bltTransferGainPctIncome,
      netReformWelfarePctIncome,
    };
  });

  const bottom40NetWelfarePct = round2(
    (quintiles[0].netReformWelfarePctIncome + quintiles[1].netReformWelfarePctIncome) / 2
  );
  const top20NetWelfarePct = quintiles[4].netReformWelfarePctIncome;

  // 16-year transition timeline (2025–2040): fiscal path, inflation decay, clean grid ramp
  const timeline: EnergyTransitionYearPoint[] = [];
  let cleanGridSharePct = 15.0;
  let carbonIntensityIdx = 100.0;

  for (let t = 0; t <= END_YEAR - START_YEAR; t++) {
    const year = START_YEAR + t;
    // Price adjustment CPI shock peaks in year 1-2 then fades over 4 years
    const cpiWave =
      t === 0
        ? peakCpiInflationAddPct * 0.85
        : t === 1
        ? peakCpiInflationAddPct
        : peakCpiInflationAddPct * Math.exp(-0.72 * (t - 1));

    // Clean energy grid accelerates with subsidy reallocation, tech learning, & higher fuel cost signal
    const annualCleanStep =
      1.15 +
      4.6 * cleanInvestPctGdp +
      26 * techLearn +
      1.4 * cut * (0.4 + 0.6 * elast);
    cleanGridSharePct = clamp(
      cleanGridSharePct + annualCleanStep * (1 - cleanGridSharePct / 95),
      15,
      88
    );

    // Subsidy burden gradually moderates as electrification reduces fossil fuel intensity
    const elecDecay = Math.pow(0.975, t * (0.5 + cut));
    const subBurdenT = round2(reformedSubsidyPctGdp * elecDecay);
    const netSavingT = round2(
      Math.max(0, baselineSubsidyPctGdp - subBurdenT) -
        (bltOutlayPctGdp * Math.pow(0.97, t) + cleanInvestPctGdp)
    );

    carbonIntensityIdx = round1(
      clamp(100 - (cleanGridSharePct - 15) * 0.92 - cut * 8 * (1 - Math.exp(-0.25 * t)), 22, 100)
    );

    timeline.push({
      year,
      subsidyBurdenPctGdp: subBurdenT,
      netFiscalSavingPctGdp: netSavingT,
      cpiInflationAddPct: round2(cpiWave),
      cleanGridSharePct: round1(cleanGridSharePct),
      carbonIntensityIdx,
    });
  }

  const cleanGrid2040Pct = timeline[timeline.length - 1].cleanGridSharePct;

  // Energy Trilemma Score (0-100): balance of fiscal affordability, equity (Q1-Q2), & clean energy
  const fiscalComponent = clamp(34 - reformedSubsidyPctGdp * 7.5 + netFiscalSavingPctGdp * 4, 0, 35);
  const equityComponent = clamp(24 + bottom40NetWelfarePct * 3.5 - peakCpiInflationAddPct * 1.4, 0, 35);
  const cleanComponent = clamp((cleanGrid2040Pct - 15) * 0.55, 0, 30);
  const trilemmaScore = round1(clamp(fiscalComponent + equityComponent + cleanComponent, 8, 98));

  let policyStatus: EnergyPolicyStatus;
  if (reformedSubsidyPctGdp >= 2.8) {
    policyStatus = "Beban Fiskal Tinggi";
  } else if (peakCpiInflationAddPct >= 4.2 || bottom40NetWelfarePct < -1.8) {
    policyStatus = "Stres Harga & Inflasi";
  } else if (bottom40NetWelfarePct >= -0.2 && trilemmaScore >= 62) {
    policyStatus = "Seimbang & Pro-Miskin";
  } else {
    policyStatus = "Transisi Berbiaya";
  }

  const equityMsg =
    bottom40NetWelfarePct >= 0
      ? `Kompensasi BLT (${params.bltRecyclingSharePct}% penghematan, akurasi ${params.bltTargetingAccuracyPct}%) menaikkan kesejahteraan bersih 40% terbawah sebesar +${bottom40NetWelfarePct.toFixed(2)}% pendapatan.`
      : `Tanpa BLT memadai, penyesuaian harga dan inflasi IHK (+${peakCpiInflationAddPct.toFixed(1)}%) menekan kelompok Q1–Q2 sebesar ${bottom40NetWelfarePct.toFixed(2)}%.`;

  const fiscalMsg =
    reformedSubsidyPctGdp >= 2.5
      ? `Beban subsidi APBN masih tinggi di ${reformedSubsidyPctGdp.toFixed(2)}% PDB (sensitivitas +${icpSensitivityPer10UsdPctGdp.toFixed(2)}% PDB per kenaikan ICP +$10/barel).`
      : `Reformasi memangkas beban subsidi menjadi ${reformedSubsidyPctGdp.toFixed(2)}% PDB, menghasilkan ruang fiskal bersih ${netFiscalSavingPctGdp >= 0 ? "+" : ""}${netFiscalSavingPctGdp.toFixed(2)}% PDB dan mendorong porsi EBT 2040 ke ${cleanGrid2040Pct.toFixed(1)}%.`;

  const narrativeId = `${fiscalMsg} ${equityMsg}`;

  return {
    baselineSubsidyPctGdp,
    reformedSubsidyPctGdp,
    grossFiscalSavingPctGdp,
    bltOutlayPctGdp,
    cleanInvestPctGdp,
    netFiscalSavingPctGdp,
    icpSensitivityPer10UsdPctGdp,
    bottom40NetWelfarePct,
    top20NetWelfarePct,
    peakCpiInflationAddPct,
    cleanGrid2040Pct,
    trilemmaScore,
    policyStatus,
    quintiles,
    timeline,
    narrativeId,
  };
}

/** 2D Sweep 1: ICP Oil Price × Subsidy Reduction (%) */
export function buildIcpCutSweep(params: EnergySubsidyParams): IcpCutCell[] {
  const icps = [55, 70, 85, 100, 115, 130];
  const cuts = [0, 20, 40, 60, 80, 100];
  const cells: IcpCutCell[] = [];

  for (const icpOilPriceUsd of icps) {
    for (const subsidyCutPct of cuts) {
      const res = runEnergySubsidySimulation({
        ...params,
        icpOilPriceUsd,
        subsidyCutPct,
      });
      cells.push({
        icpOilPriceUsd,
        subsidyCutPct,
        reformedSubsidyPctGdp: res.reformedSubsidyPctGdp,
        peakCpiInflationAddPct: res.peakCpiInflationAddPct,
      });
    }
  }
  return cells;
}

/** 2D Sweep 2: BLT Recycling Share × DTKS Targeting Accuracy */
export function buildBltTargetingSweep(
  params: EnergySubsidyParams
): BltTargetingCell[] {
  const shares = [0, 15, 30, 45, 60, 75];
  const accuracies = [35, 50, 65, 78, 88, 95];
  const cells: BltTargetingCell[] = [];

  for (const bltRecyclingSharePct of shares) {
    for (const bltTargetingAccuracyPct of accuracies) {
      const res = runEnergySubsidySimulation({
        ...params,
        bltRecyclingSharePct,
        bltTargetingAccuracyPct,
      });
      cells.push({
        bltRecyclingSharePct,
        bltTargetingAccuracyPct,
        bottom40NetWelfarePct: res.bottom40NetWelfarePct,
        netFiscalSavingPctGdp: res.netFiscalSavingPctGdp,
      });
    }
  }
  return cells;
}

/** 1D Sweep 3: Clean Grid Reallocation Share (0%–60%) */
export function buildCleanReallocSweep(
  params: EnergySubsidyParams
): CleanReallocSweepPoint[] {
  const levels = [0, 10, 20, 30, 40, 50, 60];
  return levels.map((cleanGridReallocationPct) => {
    const res = runEnergySubsidySimulation({
      ...params,
      cleanGridReallocationPct,
    });
    const last = res.timeline[res.timeline.length - 1];
    return {
      cleanGridReallocationPct,
      cleanGrid2040Pct: res.cleanGrid2040Pct,
      trilemmaScore: res.trilemmaScore,
      netFiscalSavingPctGdp: res.netFiscalSavingPctGdp,
      carbonIntensity2040Idx: last.carbonIntensityIdx,
    };
  });
}

// LocalStorage Persistence Helpers (max 6 scenarios)
function isValidScenario(item: unknown): item is SavedEnergyScenario {
  if (!item || typeof item !== "object") return false;
  const x = item as Record<string, unknown>;
  return (
    typeof x.id === "string" &&
    typeof x.name === "string" &&
    typeof x.caseId === "string" &&
    x.params !== null &&
    typeof x.params === "object" &&
    typeof x.reformedSubsidyPctGdp === "number" &&
    typeof x.bottom40NetWelfarePct === "number"
  );
}

export function loadSavedEnergyScenarios(): SavedEnergyScenario[] {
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

export function saveEnergyScenario(
  name: string,
  cs: EnergyCaseStudy,
  params: EnergySubsidyParams,
  result: EnergySubsidyResult
): SavedEnergyScenario[] {
  const existing = loadSavedEnergyScenarios();
  const entry: SavedEnergyScenario = {
    id: `en_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: name.trim(),
    createdAt: new Date().toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }),
    caseId: cs.id,
    episodeLabel: cs.shortLabel,
    params: { ...params },
    reformedSubsidyPctGdp: result.reformedSubsidyPctGdp,
    netFiscalSavingPctGdp: result.netFiscalSavingPctGdp,
    bottom40NetWelfarePct: result.bottom40NetWelfarePct,
    cleanGrid2040Pct: result.cleanGrid2040Pct,
    policyStatus: result.policyStatus,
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

export function deleteEnergyScenario(id: string): SavedEnergyScenario[] {
  const next = loadSavedEnergyScenarios().filter((s) => s.id !== id);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }
  return next;
}

export function clearEnergyScenarios(): SavedEnergyScenario[] {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  }
  return [];
}
