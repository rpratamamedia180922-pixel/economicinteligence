export interface TaylorRuleParams {
  actualInflationPct: number; // pi (0.0 - 10.0 %)
  targetInflationPct: number; // pi* (1.0 - 5.0 %, BI target ~2.5%)
  outputGapPct: number; // y = (Y - Y*)/Y* (-6.0 - +6.0 %)
  neutralRealRatePct: number; // r* (0.5 - 4.5 %)
  currentBiRatePct: number; // current / lagged policy rate (1.0 - 12.0 %)
  inflationWeight: number; // phi_pi (-0.30 - 1.50; >0 satisfies Taylor Principle)
  outputWeight: number; // phi_y (0.00 - 1.50)
  smoothingRho: number; // rho (0.00 - 0.90) inertial smoothing
  fxDepreciationPct: number; // delta_e (-8.0 - +15.0 % YoY depreciation)
  fxWeight: number; // phi_e (0.00 - 0.40) open-economy BI FX response
}

export interface TaylorDecompositionItem {
  key: string;
  label: string;
  contributionPct: number;
  kind: "base" | "gap" | "total";
}

export interface TaylorReactionCurvePoint {
  inflationPct: number;
  fisherNeutralPct: number; // r* + pi (slope 1)
  recessionRatePct: number; // y = -2%
  baselineRatePct: number; // y = 0%
  overheatRatePct: number; // y = +2%
}

export interface TaylorForwardQuarter {
  quarter: number;
  label: string;
  inflationPct: number;
  outputGapPct: number;
  smoothedRatePct: number;
  unsmoothedRatePct: number;
}

export interface TaylorMatrixRow {
  outputGapPct: number;
  ratesByInflation: Array<{
    inflationPct: number;
    recommendedRatePct: number;
  }>;
}

export interface TaylorCaseStudy {
  id: string;
  shortLabel: string;
  episode: string;
  categoryTag: "Indonesia (BI)" | "Studi Klasik Global";
  period: string;
  contextSummary: string;
  policyLesson: string;
  params: TaylorRuleParams;
}

export interface TaylorPreset {
  id: string;
  label: string;
  description: string;
  params: TaylorRuleParams;
}

export interface TaylorRuleResult {
  params: TaylorRuleParams;
  inflationGapPct: number;
  inflationContributionPct: number;
  outputContributionPct: number;
  fxContributionPct: number;
  taylor1993RatePct: number;
  taylor1999RatePct: number;
  unconstrainedTargetRatePct: number;
  targetRatePct: number; // clamped at ZLB >= 0
  smoothedRatePct: number;
  rdgRoundedRatePct: number; // rounded to 0.25% BI step
  rateGapVsCurrentBps: number; // (rdgRoundedRatePct - currentBiRatePct) * 100
  rdgDecision: "Naikkan BI-Rate" | "Pertahankan BI-Rate" | "Pangkas BI-Rate";
  policyStance: "Hawkish (Ketat)" | "Netral" | "Dovish (Longgar)";
  realPolicyRatePct: number; // targetRatePct - pi
  neutralNominalRatePct: number; // r* + pi*
  totalInflationSlope: number; // 1 + phi_pi
  satisfiesTaylorPrinciple: boolean;
  isZeroLowerBound: boolean;
  decomposition: TaylorDecompositionItem[];
  reactionCurves: TaylorReactionCurvePoint[];
  forwardPath: TaylorForwardQuarter[];
  decisionMatrix: TaylorMatrixRow[];
  matrixInflations: number[];
  verdictSummary: string;
  stabilityNote: string;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function round2(v: number): number {
  return Math.round(v * 100) / 100;
}

export function roundToQuarterPct(v: number): number {
  return round2(Math.round(v / 0.25) * 0.25);
}

export const DEFAULT_TAYLOR_PARAMS: TaylorRuleParams = {
  actualInflationPct: 2.8,
  targetInflationPct: 2.5,
  outputGapPct: 0.4,
  neutralRealRatePct: 2.5,
  currentBiRatePct: 5.75,
  inflationWeight: 0.5,
  outputWeight: 0.5,
  smoothingRho: 0.65,
  fxDepreciationPct: 2.0,
  fxWeight: 0.1,
};

export const TAYLOR_PRESETS: TaylorPreset[] = [
  {
    id: "bi_baseline_2024",
    label: "Acuan Normal BI (2024–25)",
    description:
      "Inflasi inti terjaga di 2,8% mendekati sasaran 2,5%, output gap sedikit positif (+0,4%), dan respons kurs moderat.",
    params: { ...DEFAULT_TAYLOR_PARAMS },
  },
  {
    id: "bi_inflation_surge",
    label: "Lonjakan Inflasi Pangan/BBM",
    description:
      "Inflasi melompat ke 5,6% jauh di atas sasaran 2,5%: Aturan Taylor menuntut kenaikan suku bunga di atas 1-for-1 (Prinsip Taylor).",
    params: {
      actualInflationPct: 5.6,
      targetInflationPct: 2.5,
      outputGapPct: 1.2,
      neutralRealRatePct: 2.5,
      currentBiRatePct: 5.75,
      inflationWeight: 0.6,
      outputWeight: 0.5,
      smoothingRho: 0.55,
      fxDepreciationPct: 4.5,
      fxWeight: 0.15,
    },
  },
  {
    id: "bi_recession_cut",
    label: "Pelemahan Output & Pemangkasan",
    description:
      "Inflasi landai 1,8% dan output gap negatif −2,2%: kalkulator merekomendasikan pemangkasan BI-Rate untuk menopang pemulihan.",
    params: {
      actualInflationPct: 1.8,
      targetInflationPct: 2.5,
      outputGapPct: -2.2,
      neutralRealRatePct: 2.25,
      currentBiRatePct: 5.75,
      inflationWeight: 0.5,
      outputWeight: 0.75,
      smoothingRho: 0.6,
      fxDepreciationPct: -1.0,
      fxWeight: 0.05,
    },
  },
  {
    id: "taylor_1993_classic",
    label: "Taylor (1993) Klasik",
    description:
      "Spesifikasi asli John Taylor (r* = 2,0%, π* = 2,0%, φ_π = 0,5, φ_y = 0,5) tanpa bobot kurs maupun smoothing.",
    params: {
      actualInflationPct: 3.4,
      targetInflationPct: 2.0,
      outputGapPct: 1.0,
      neutralRealRatePct: 2.0,
      currentBiRatePct: 5.25,
      inflationWeight: 0.5,
      outputWeight: 0.5,
      smoothingRho: 0.0,
      fxDepreciationPct: 0.0,
      fxWeight: 0.0,
    },
  },
  {
    id: "taylor_principle_violation",
    label: "Pelanggaran Prinsip Taylor (φ_π ≤ 0)",
    description:
      "Bobot inflasi negatif (−0,2) membuat suku bunga riil justru turun saat inflasi naik, memicu ketidakstabilan makro.",
    params: {
      actualInflationPct: 5.0,
      targetInflationPct: 2.5,
      outputGapPct: 1.5,
      neutralRealRatePct: 2.0,
      currentBiRatePct: 5.5,
      inflationWeight: -0.2,
      outputWeight: 0.5,
      smoothingRho: 0.4,
      fxDepreciationPct: 0.0,
      fxWeight: 0.0,
    },
  },
];

export const TAYLOR_CASE_STUDIES: TaylorCaseStudy[] = [
  {
    id: "idn_2024_rupiah",
    shortLabel: "BI Hawkish Kurs & SRBI (2024)",
    episode: "Bank Indonesia — Pertahanan Stabilitas Rupiah & Inflasi Terkendali",
    categoryTag: "Indonesia (BI)",
    period: "2024",
    contextSummary:
      "Meskipun inflasi IHK domestik berada dalam koridor sasaran 2,5%±1%, tekanan depresiasi Rupiah global mendorong BI mempertahankan BI-Rate lebih tinggi melalui mandat ganda stabilitas nilai tukar.",
    policyLesson:
      "Pada ekonomi terbuka kecil seperti Indonesia, memasukkan komponen Δkurs (φ_e > 0) menjembatani selisih antara Taylor standar (yang menyarankan 5,0%–5,25%) dan keputusan BI-Rate aktual 6,00%–6,25%.",
    params: {
      actualInflationPct: 2.75,
      targetInflationPct: 2.5,
      outputGapPct: 0.1,
      neutralRealRatePct: 2.5,
      currentBiRatePct: 6.0,
      inflationWeight: 0.5,
      outputWeight: 0.5,
      smoothingRho: 0.65,
      fxDepreciationPct: 6.5,
      fxWeight: 0.2,
    },
  },
  {
    id: "idn_2020_covid",
    shortLabel: "BI Pelonggaran Pandemi (2020)",
    episode: "Bank Indonesia — Respons Output Gap Negatif Dalam Saat COVID-19",
    categoryTag: "Indonesia (BI)",
    period: "2020",
    contextSummary:
      "Kontraksi ekonomi membuka output gap negatif (−3,2%) sementara inflasi melemah di 1,7%, memberi ruang BI menurunkan suku bunga acuan secara bertahap.",
    policyLesson:
      "Bobot output gap (φ_y) dan smoothing (ρ) menjelaskan mengapa BI memangkas suku bunga bertahap 25 bps per RDG daripada memotong drastis sekaligus.",
    params: {
      actualInflationPct: 1.7,
      targetInflationPct: 3.0,
      outputGapPct: -3.2,
      neutralRealRatePct: 2.25,
      currentBiRatePct: 4.5,
      inflationWeight: 0.5,
      outputWeight: 0.75,
      smoothingRho: 0.6,
      fxDepreciationPct: 2.0,
      fxWeight: 0.1,
    },
  },
  {
    id: "us_volcker_1981",
    shortLabel: "Volcker Disinflation AS (1981)",
    episode: "Federal Reserve Era Paul Volcker — Pengetatan Agresif Mematahkan Inflasi",
    categoryTag: "Studi Klasik Global",
    period: "1980–1982",
    contextSummary:
      "Inflasi tinggi ~8,5% membutuhkan suku bunga nominal di atas dua digit agar suku bunga riil melonjak positif dan mengekang ekspektasi inflasi.",
    policyLesson:
      "Menunjukkan Prinsip Taylor ekstrem (φ_π > 1,0): kenaikan suku bunga nominal melampaui kenaikan inflasi sehingga suku bunga riil r = i − π mengetat tajam.",
    params: {
      actualInflationPct: 8.5,
      targetInflationPct: 2.5,
      outputGapPct: -1.2,
      neutralRealRatePct: 2.5,
      currentBiRatePct: 11.5,
      inflationWeight: 1.0,
      outputWeight: 0.5,
      smoothingRho: 0.35,
      fxDepreciationPct: 0.0,
      fxWeight: 0.0,
    },
  },
  {
    id: "us_1970s_failure",
    shortLabel: "Inflasi 1970-an (Pra-Taylor)",
    episode: "Era Great Inflation 1970-an — Pelanggaran Prinsip Taylor",
    categoryTag: "Studi Klasik Global",
    period: "1973–1978",
    contextSummary:
      "Bank sentral terlalu akomodatif (respons inflasi < 1-for-1), membiarkan suku bunga riil turun ketika inflasi naik dengan harapan menjaga pengangguran tetap rendah.",
    policyLesson:
      "Pelanggaran Prinsip Taylor (1 + φ_π ≤ 1) menghasilkan dinamika eksplosif di mana inflasi dan ekspektasi terus merambat naik tanpa jangkar.",
    params: {
      actualInflationPct: 6.8,
      targetInflationPct: 2.5,
      outputGapPct: 1.8,
      neutralRealRatePct: 2.0,
      currentBiRatePct: 6.5,
      inflationWeight: -0.25,
      outputWeight: 0.6,
      smoothingRho: 0.45,
      fxDepreciationPct: 0.0,
      fxWeight: 0.0,
    },
  },
];

export function runTaylorRuleSimulation(
  input: TaylorRuleParams
): TaylorRuleResult {
  const p: TaylorRuleParams = {
    actualInflationPct: clamp(input.actualInflationPct, 0, 12),
    targetInflationPct: clamp(input.targetInflationPct, 1, 6),
    outputGapPct: clamp(input.outputGapPct, -6, 6),
    neutralRealRatePct: clamp(input.neutralRealRatePct, 0.5, 5),
    currentBiRatePct: clamp(input.currentBiRatePct, 0.25, 16),
    inflationWeight: clamp(input.inflationWeight, -0.4, 1.5),
    outputWeight: clamp(input.outputWeight, 0, 1.5),
    smoothingRho: clamp(input.smoothingRho, 0, 0.9),
    fxDepreciationPct: clamp(input.fxDepreciationPct, -8, 15),
    fxWeight: clamp(input.fxWeight, 0, 0.4),
  };

  const inflationGap = p.actualInflationPct - p.targetInflationPct;
  const infContrib = p.inflationWeight * inflationGap;
  const outContrib = p.outputWeight * p.outputGapPct;
  const fxContrib = p.fxWeight * p.fxDepreciationPct;

  const taylor1993Raw =
    p.neutralRealRatePct +
    p.actualInflationPct +
    0.5 * inflationGap +
    0.5 * p.outputGapPct;
  const taylor1999Raw =
    p.neutralRealRatePct +
    p.actualInflationPct +
    0.5 * inflationGap +
    1.0 * p.outputGapPct;

  const unconstrainedTarget =
    p.neutralRealRatePct +
    p.actualInflationPct +
    infContrib +
    outContrib +
    fxContrib;
  const isZeroLowerBound = unconstrainedTarget <= 0.05;
  const targetRate = Math.max(0, unconstrainedTarget);

  const smoothedRaw =
    p.smoothingRho * p.currentBiRatePct + (1 - p.smoothingRho) * targetRate;
  const smoothedRate = Math.max(0, smoothedRaw);
  const rdgRounded = Math.max(0, roundToQuarterPct(smoothedRate));

  const diffBps = Math.round((rdgRounded - p.currentBiRatePct) * 100);
  let rdgDecision: TaylorRuleResult["rdgDecision"] = "Pertahankan BI-Rate";
  if (diffBps >= 12) {
    rdgDecision = "Naikkan BI-Rate";
  } else if (diffBps <= -12) {
    rdgDecision = "Pangkas BI-Rate";
  }

  const neutralNominal = p.neutralRealRatePct + p.targetInflationPct;
  let policyStance: TaylorRuleResult["policyStance"] = "Netral";
  if (targetRate >= neutralNominal + 0.45) {
    policyStance = "Hawkish (Ketat)";
  } else if (targetRate <= neutralNominal - 0.45) {
    policyStance = "Dovish (Longgar)";
  }

  const totalInflationSlope = round2(1 + p.inflationWeight);
  const satisfiesTaylorPrinciple = p.inflationWeight > 0;

  const decomposition: TaylorDecompositionItem[] = [
    {
      key: "r_star",
      label: "Bunga Riil Netral (r*)",
      contributionPct: round2(p.neutralRealRatePct),
      kind: "base",
    },
    {
      key: "pi",
      label: "Inflasi Aktual (π)",
      contributionPct: round2(p.actualInflationPct),
      kind: "base",
    },
    {
      key: "pi_gap",
      label: `Kesenjangan Inflasi (φ_π·Δπ)`,
      contributionPct: round2(infContrib),
      kind: "gap",
    },
    {
      key: "out_gap",
      label: `Output Gap (φ_y·y)`,
      contributionPct: round2(outContrib),
      kind: "gap",
    },
    {
      key: "fx_gap",
      label: `Tekanan Kurs (φ_e·Δe)`,
      contributionPct: round2(fxContrib),
      kind: "gap",
    },
    {
      key: "target",
      label: "Sasaran Taylor Murni (i*)",
      contributionPct: round2(targetRate),
      kind: "total",
    },
    {
      key: "smooth",
      label: `RDG Tersmooth (ρ=${round2(p.smoothingRho)})`,
      contributionPct: round2(rdgRounded),
      kind: "total",
    },
  ];

  // Reaction Curves i(pi) across inflation 0..9% for y = -2%, 0%, +2%
  const reactionCurves: TaylorReactionCurvePoint[] = [];
  for (let pi = 0; pi <= 9; pi += 0.5) {
    const gap = pi - p.targetInflationPct;
    const common = p.neutralRealRatePct + pi + p.inflationWeight * gap + fxContrib;
    reactionCurves.push({
      inflationPct: pi,
      fisherNeutralPct: round2(p.neutralRealRatePct + pi),
      recessionRatePct: round2(Math.max(0, common + p.outputWeight * -2.0)),
      baselineRatePct: round2(Math.max(0, common)),
      overheatRatePct: round2(Math.max(0, common + p.outputWeight * 2.0)),
    });
  }

  // Forward 12-quarter dynamic macro convergence under active Taylor parameters
  // NK IS curve + NK Phillips Curve stylized dynamics
  const forwardPath: TaylorForwardQuarter[] = [];
  let piQ = p.actualInflationPct;
  let yQ = p.outputGapPct;
  let iPrev = p.currentBiRatePct;

  for (let q = 0; q <= 12; q += 1) {
    const gapQ = piQ - p.targetInflationPct;
    const unsmoothedQ = Math.max(
      0,
      p.neutralRealRatePct +
        piQ +
        p.inflationWeight * gapQ +
        p.outputWeight * yQ +
        fxContrib * Math.pow(0.75, q)
    );
    const smoothedQ =
      q === 0
        ? p.currentBiRatePct
        : Math.max(0, p.smoothingRho * iPrev + (1 - p.smoothingRho) * unsmoothedQ);

    forwardPath.push({
      quarter: q,
      label: `Q${q}`,
      inflationPct: round2(piQ),
      outputGapPct: round2(yQ),
      smoothedRatePct: round2(smoothedQ),
      unsmoothedRatePct: round2(unsmoothedQ),
    });

    // Update next quarter state via real rate gap vs neutral real rate r*
    const realRateGap = smoothedQ - piQ - p.neutralRealRatePct;
    const nextY = clamp(0.68 * yQ - 0.36 * realRateGap, -8, 8);
    const nextPi = clamp(
      p.targetInflationPct + 0.72 * (piQ - p.targetInflationPct) + 0.22 * nextY,
      0,
      18
    );
    yQ = nextY;
    piQ = nextPi;
    iPrev = smoothedQ;
  }

  // Policy Decision Matrix across Inflation (1.5..6.5%) x Output Gap (-2..+2%)
  const matrixInflations = [1.5, 2.5, 3.5, 4.5, 5.5, 6.5];
  const matrixOutputs = [2.0, 1.0, 0.0, -1.0, -2.0];
  const decisionMatrix: TaylorMatrixRow[] = matrixOutputs.map((yVal) => ({
    outputGapPct: yVal,
    ratesByInflation: matrixInflations.map((piVal) => {
      const raw = Math.max(
        0,
        p.neutralRealRatePct +
          piVal +
          p.inflationWeight * (piVal - p.targetInflationPct) +
          p.outputWeight * yVal +
          fxContrib
      );
      return {
        inflationPct: piVal,
        recommendedRatePct: roundToQuarterPct(raw),
      };
    }),
  }));

  const verdictSummary = `Aturan Taylor murni merekomendasikan suku bunga sasaran ${round2(targetRate).toFixed(2)}% (Taylor 1993: ${round2(Math.max(0, taylor1993Raw)).toFixed(2)}%). Dengan faktor inersia ρ=${round2(p.smoothingRho).toFixed(2)} dari BI-Rate ${p.currentBiRatePct.toFixed(2)}%, rekomendasi RDG berada di ${rdgRounded.toFixed(2)}% (${rdgDecision}, selisih ${diffBps >= 0 ? "+" : ""}${diffBps} bps).`;

  const stabilityNote = satisfiesTaylorPrinciple
    ? `Prinsip Taylor terpenuhi (kemiringan respons inflasi 1 + φ_π = ${totalInflationSlope.toFixed(2)} > 1,00): kenaikan inflasi 1% direspons kenaikan suku bunga nominal lebih dari 1% sehingga suku bunga riil naik dan inflasi kembali konvergen ke π* = ${p.targetInflationPct.toFixed(1)}%.`
    : `Peringatan: Prinsip Taylor dilanggar (1 + φ_π = ${totalInflationSlope.toFixed(2)} ≤ 1,00)! Saat inflasi naik, suku bunga riil justru turun sehingga ekonomi berisiko terjebak spiral inflasi atau deflasi.`;

  return {
    params: p,
    inflationGapPct: round2(inflationGap),
    inflationContributionPct: round2(infContrib),
    outputContributionPct: round2(outContrib),
    fxContributionPct: round2(fxContrib),
    taylor1993RatePct: round2(Math.max(0, taylor1993Raw)),
    taylor1999RatePct: round2(Math.max(0, taylor1999Raw)),
    unconstrainedTargetRatePct: round2(unconstrainedTarget),
    targetRatePct: round2(targetRate),
    smoothedRatePct: round2(smoothedRate),
    rdgRoundedRatePct: rdgRounded,
    rateGapVsCurrentBps: diffBps,
    rdgDecision,
    policyStance,
    realPolicyRatePct: round2(targetRate - p.actualInflationPct),
    neutralNominalRatePct: round2(neutralNominal),
    totalInflationSlope,
    satisfiesTaylorPrinciple,
    isZeroLowerBound,
    decomposition,
    reactionCurves,
    forwardPath,
    decisionMatrix,
    matrixInflations,
    verdictSummary,
    stabilityNote,
  };
}
