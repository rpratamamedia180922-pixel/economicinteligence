export interface MonetaryTransmissionParams {
  policyShockBps: number; // -300 to +300 bps (perubahan BI-Rate)
  insideLagQuarters: number; // 0, 1, or 2 quarters (jeda pengenalan & RDG)
  bankPassThroughPct: number; // 20 - 100 % (rambatan bunga ke deposito & kredit)
  creditChannelWeight: number; // 0.1 - 1.5 (kekuatan kanal kredit & financial accelerator)
  fxOpennessWeight: number; // 0.0 - 1.5 (sensitivitas nilai tukar UIP & impor)
  assetPriceWeight: number; // 0.0 - 1.2 (elastisitas harga aset & Tobin's q)
  priceStickinessPct: number; // 20 - 90 % (kekakuan harga Calvo)
}

export interface TransmissionQuarterPoint {
  quarter: number; // 0..12
  label: string;
  policyRateDeltaBps: number;
  retailRateDeltaBps: number;
  creditGrowthDeltaPct: number;
  fxAppreciationPct: number;
  assetPriceDeltaPct: number;
  rateOutputPct: number;
  creditOutputPct: number;
  fxOutputPct: number;
  assetOutputPct: number;
  outputGapDeltaPct: number;
  inflationDeltaPct: number;
}

export interface ChannelContributionSummary {
  key: "rate" | "credit" | "fx" | "asset";
  label: string;
  peakQuarter: number;
  peakOutputImpactPct: number;
  peakInflationImpactPct: number;
  shareOfTotalOutputPct: number;
  speedTag: "Cepat (Q1–Q2)" | "Menengah (Q2–Q4)" | "Lambat (Q3–Q5)";
}

export interface TransmissionSweepPoint {
  paramValuePct: number;
  peakOutputAbsPct: number;
  peakInflationAbsPct: number;
  peakInflationQuarter: number;
  cumulativeSacrificePct: number;
}

export interface TransmissionPreset {
  id: string;
  label: string;
  description: string;
  params: MonetaryTransmissionParams;
}

export interface TransmissionCaseStudy {
  id: string;
  shortLabel: string;
  episode: string;
  categoryTag: "Indonesia (BI)" | "Ilustrasi Teori Klasik";
  period: string;
  contextSummary: string;
  transmissionLesson: string;
  params: MonetaryTransmissionParams;
}

export interface SavedTransmissionScenario {
  id: string;
  name: string;
  caseId: string;
  caseLabel: string;
  params: MonetaryTransmissionParams;
  peakOutputDeltaPct: number;
  peakOutputQuarter: number;
  peakInflationDeltaPct: number;
  peakInflationQuarter: number;
  overshootRisk: string;
  createdAt: string;
}

export interface MonetaryTransmissionResult {
  params: MonetaryTransmissionParams;
  directionLabel: "Pengetatan" | "Pelonggaran" | "Netral";
  retailRateEndBps: number;
  effectivePassThroughPct: number;
  peakCreditDeltaPct: number;
  peakFxDeltaPct: number;
  peakAssetDeltaPct: number;
  peakOutputDeltaPct: number;
  peakOutputQuarter: number;
  peakInflationDeltaPct: number;
  peakInflationQuarter: number;
  outsideLagOutputQuarters: number;
  outsideLagInflationQuarters: number;
  cumulativeOutputDeltaPct: number;
  cumulativeInflationDeltaPct: number;
  overshootRisk: "Rendah" | "Moderat" | "Tinggi";
  trajectory: TransmissionQuarterPoint[];
  channelContributions: ChannelContributionSummary[];
  diagnosisText: string;
  overshootWarningText: string;
}

const STORAGE_TRANSMISSION_KEY = "ei_monetary_transmission_scenarios_v1";

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function round1(v: number): number {
  const r = Math.round(v * 10) / 10;
  return r === 0 ? 0 : r;
}

function round2(v: number): number {
  const r = Math.round(v * 100) / 100;
  return r === 0 ? 0 : r;
}

/**
 * Smooth hump-shaped distributed lag kernel normalized so peak value == 1.0 at x = tauPeak.
 */
function humpKernel(qRel: number, tauPeak: number, width: number): number {
  if (qRel < 0) return 0;
  const x = qRel + 0.35;
  const peakX = Math.max(0.5, tauPeak + 0.35);
  const ratio = x / peakX;
  return Math.pow(ratio, width) * Math.exp(width * (1 - ratio));
}

export const DEFAULT_TRANSMISSION_PARAMS: MonetaryTransmissionParams = {
  policyShockBps: 100,
  insideLagQuarters: 1,
  bankPassThroughPct: 68,
  creditChannelWeight: 0.85,
  fxOpennessWeight: 0.75,
  assetPriceWeight: 0.5,
  priceStickinessPct: 60,
};

export const TRANSMISSION_PRESETS: TransmissionPreset[] = [
  {
    id: "normal_bi_tightening",
    label: "Pengetatan Normal BI (+100 bps)",
    description:
      "Kenaikan BI-Rate 100 bps dengan pass-through perbankan 68% dan jeda keputusan 1 kuartal.",
    params: { ...DEFAULT_TRANSMISSION_PARAMS },
  },
  {
    id: "bi_easing_recovery",
    label: "Pelonggaran Pemulihan (−150 bps)",
    description:
      "Pemangkasan suku bunga agresif untuk mendorong kredit investasi serta melemahkan kurs secara terkendali.",
    params: {
      policyShockBps: -150,
      insideLagQuarters: 1,
      bankPassThroughPct: 62,
      creditChannelWeight: 0.9,
      fxOpennessWeight: 0.8,
      assetPriceWeight: 0.6,
      priceStickinessPct: 55,
    },
  },
  {
    id: "weak_credit_passthrough",
    label: "Pass-Through Kredit Macet (30%)",
    description:
      "Perbankan menimbun likuiditas dan enggan menyesuaikan bunga kredit, melemahkan kanal suku bunga & kredit.",
    params: {
      policyShockBps: -200,
      insideLagQuarters: 1,
      bankPassThroughPct: 30,
      creditChannelWeight: 0.35,
      fxOpennessWeight: 0.6,
      assetPriceWeight: 0.3,
      priceStickinessPct: 70,
    },
  },
  {
    id: "open_fx_sensitive",
    label: "Ekonomi Terbuka Sensitif Kurs",
    description:
      "Keterbukaan modal tinggi mempercepat efek apresiasi nilai tukar terhadap inflasi barang impor pada Q1–Q3.",
    params: {
      policyShockBps: 150,
      insideLagQuarters: 0,
      bankPassThroughPct: 75,
      creditChannelWeight: 0.75,
      fxOpennessWeight: 1.4,
      assetPriceWeight: 0.65,
      priceStickinessPct: 45,
    },
  },
  {
    id: "high_price_rigidity",
    label: "Kekakuan Harga Tinggi (Lag Panjang)",
    description:
      "Harga dan upah kaku (85%) membuat inflasi baru memuncak di kuartal 7–9 dengan pengorbanan output besar.",
    params: {
      policyShockBps: 175,
      insideLagQuarters: 2,
      bankPassThroughPct: 70,
      creditChannelWeight: 1.0,
      fxOpennessWeight: 0.5,
      assetPriceWeight: 0.5,
      priceStickinessPct: 85,
    },
  },
];

export const TRANSMISSION_CASE_STUDIES: TransmissionCaseStudy[] = [
  {
    id: "bi_2022_2024_hike",
    shortLabel: "BI Siklus Kenaikan Rate (2022–24)",
    episode: "Bank Indonesia — Siklus Kenaikan BI-Rate (+275 bps) & Transmisi Kurs",
    categoryTag: "Indonesia (BI)",
    period: "2022–2024",
    contextSummary:
      "BI menaikkan suku bunga acuan bertahap untuk menjangkar ekspektasi inflasi pasca-BBM dan menjaga stabilitas Rupiah di tengah suku bunga global tinggi.",
    transmissionLesson:
      "Kanal nilai tukar dan pasar uang (SRBI/PUAB) bereaksi cepat dalam 1–2 kuartal, sedangkan suku bunga kredit modal kerja perbankan merespons lebih lambat dan parsial.",
    params: {
      policyShockBps: 250,
      insideLagQuarters: 1,
      bankPassThroughPct: 58,
      creditChannelWeight: 0.75,
      fxOpennessWeight: 1.1,
      assetPriceWeight: 0.45,
      priceStickinessPct: 60,
    },
  },
  {
    id: "bi_2016_bi7drr",
    shortLabel: "BI Reformasi BI7DRR (2016)",
    episode: "Bank Indonesia — Penguatan Sinyal Suku Bunga Acuan BI 7-Day Repo",
    categoryTag: "Indonesia (BI)",
    period: "2016–2017",
    contextSummary:
      "Pergeseran jangkar dari BI Rate 12 bulan ke BI7DRR tenor 7 hari memperpendek jeda transmisi dari operasi moneter ke suku bunga PUAB dan kredit bank.",
    transmissionLesson:
      "Menurunkan inside lag dan menaikkan pass-through perbankan membuat porsi kecil perubahan suku bunga acuan berdampak lebih cepat tanpa kejutan berlebihan.",
    params: {
      policyShockBps: -125,
      insideLagQuarters: 0,
      bankPassThroughPct: 78,
      creditChannelWeight: 0.85,
      fxOpennessWeight: 0.7,
      assetPriceWeight: 0.55,
      priceStickinessPct: 52,
    },
  },
  {
    id: "bi_2020_slack",
    shortLabel: "BI Pemangkasan Pandemi (2020)",
    episode: "Bank Indonesia — Hambatan Kanal Kredit saat Risiko Kredit Tinggi",
    categoryTag: "Indonesia (BI)",
    period: "2020–2021",
    contextSummary:
      "Meski BI menurunkan suku bunga 125 bps dan melonggarkan GWM, bank cenderung berhati-hati menyalurkan kredit baru sehingga pass-through kredit tertahan.",
    transmissionLesson:
      "Ketika selera risiko perbankan melemah (bank lending channel lemah), pelonggaran moneter saja membutuhkan koordinasi fiskal atau penjaminan kredit.",
    params: {
      policyShockBps: -125,
      insideLagQuarters: 1,
      bankPassThroughPct: 36,
      creditChannelWeight: 0.35,
      fxOpennessWeight: 0.55,
      assetPriceWeight: 0.4,
      priceStickinessPct: 68,
    },
  },
  {
    id: "friedman_lags",
    shortLabel: "Friedman Long & Variable Lags",
    episode: "Teori Klasik Monetaris — Milton Friedman (Lag Panjang & Bervariasi)",
    categoryTag: "Ilustrasi Teori Klasik",
    period: "1961 / Klasik",
    contextSummary:
      "Friedman memperingatkan bahwa kebijakan moneter bekerja dengan jeda panjang (4–8 kuartal hingga inflasi) yang bervariasi menurut kondisi ekonomi.",
    transmissionLesson:
      "Mengabaikan outside lag dan menaikkan bunga terus-menerus sebelum dampak kuartal lalu tiba berisiko memicu resesi berlebih (policy overshoot).",
    params: {
      policyShockBps: 200,
      insideLagQuarters: 2,
      bankPassThroughPct: 70,
      creditChannelWeight: 0.95,
      fxOpennessWeight: 0.45,
      assetPriceWeight: 0.55,
      priceStickinessPct: 80,
    },
  },
  {
    id: "bernanke_credit",
    shortLabel: "Bernanke–Gertler Akselerator Keuangan",
    episode: "Teori Klasik — Kanal Kredit & Financial Accelerator",
    categoryTag: "Ilustrasi Teori Klasik",
    period: "1995–1999",
    contextSummary:
      "Pengetatan moneter menurunkan nilai agunan perusahaan dan memperlebar premi pembiayaan eksternal, melipatgandakan kontraksi kredit perbankan.",
    transmissionLesson:
      "Kanal kredit bertindak sebagai pengganda (amplifier) atas kanal suku bunga murni sehingga guncangan moderat dapat berdampak besar pada sektor riil.",
    params: {
      policyShockBps: 150,
      insideLagQuarters: 1,
      bankPassThroughPct: 75,
      creditChannelWeight: 1.45,
      fxOpennessWeight: 0.4,
      assetPriceWeight: 0.95,
      priceStickinessPct: 58,
    },
  },
  {
    id: "dornbusch_overshoot",
    shortLabel: "Dornbusch Exchange Rate Overshooting",
    episode: "Teori Klasik Ekonomi Terbuka — Rudiger Dornbusch (1976)",
    categoryTag: "Ilustrasi Teori Klasik",
    period: "1976",
    contextSummary:
      "Karena harga barang menyesuaikan lambat sementara pasar valas bergerak instan, kenaikan suku bunga memicu apresiasi kurs awal melampaui keseimbangan jangka panjang.",
    transmissionLesson:
      "Pada ekonomi terbuka, kanal nilai tukar mempercepat penjinakan inflasi impor lebih awal daripada penyesuaian output domestik.",
    params: {
      policyShockBps: 175,
      insideLagQuarters: 0,
      bankPassThroughPct: 68,
      creditChannelWeight: 0.7,
      fxOpennessWeight: 1.5,
      assetPriceWeight: 0.65,
      priceStickinessPct: 65,
    },
  },
];

export function runMonetaryTransmissionSimulation(
  input: MonetaryTransmissionParams
): MonetaryTransmissionResult {
  const p: MonetaryTransmissionParams = {
    policyShockBps: clamp(input.policyShockBps, -300, 300),
    insideLagQuarters: Math.round(clamp(input.insideLagQuarters, 0, 2)),
    bankPassThroughPct: clamp(input.bankPassThroughPct, 20, 100),
    creditChannelWeight: clamp(input.creditChannelWeight, 0.1, 1.5),
    fxOpennessWeight: clamp(input.fxOpennessWeight, 0, 1.5),
    assetPriceWeight: clamp(input.assetPriceWeight, 0, 1.2),
    priceStickinessPct: clamp(input.priceStickinessPct, 20, 90),
  };

  const shockPctPts = p.policyShockBps / 100; // +100 bps = +1.00%
  const ptRatio = p.bankPassThroughPct / 100;
  const sticky = p.priceStickinessPct / 100;
  const flex = 1 - sticky;

  const trajectory: TransmissionQuarterPoint[] = [];

  let peakRateOutAbs = 0;
  let peakRateQ = 0;
  let peakCreditOutAbs = 0;
  let peakCreditQ = 0;
  let peakFxOutAbs = 0;
  let peakFxQ = 0;
  let peakAssetOutAbs = 0;
  let peakAssetQ = 0;

  let peakOutVal = 0;
  let peakOutQ = 0;
  let peakInfVal = 0;
  let peakInfQ = 0;
  let peakCreditVal = 0;
  let peakFxVal = 0;
  let peakAssetVal = 0;

  let cumOutput = 0;
  let cumInflation = 0;

  // Lag timing shifts longer with price stickiness
  const infPeakShift = 1.6 * sticky;

  for (let q = 0; q <= 12; q += 1) {
    const qRel = q - p.insideLagQuarters;
    const isActive = qRel >= 0;

    // 1. Policy rate step applied once inside lag clears, gradually normalizes after Q8
    const policyActiveBps = isActive
      ? p.policyShockBps * (qRel <= 6 ? 1 : Math.exp(-(qRel - 6) * 0.18))
      : 0;

    // 2. Retail lending rate pass-through (gradual adjustment toward shock * ptRatio)
    const retailAdjust = isActive ? 1 - Math.exp(-(qRel + 0.55) / 1.55) : 0;
    const retailRateDeltaBps = Math.round(policyActiveBps * ptRatio * retailAdjust);

    // 3. Bank credit growth channel (peaks ~Q3-Q4 after policy hits)
    const creditKernel = isActive ? humpKernel(qRel, 3.2, 2.2) : 0;
    const creditGrowthDeltaPct =
      -shockPctPts * (0.65 + 1.35 * p.creditChannelWeight) * (0.4 + 0.6 * ptRatio) * creditKernel;

    // 4. FX Appreciation (Dornbusch quick overshooting at qRel = 0..1)
    const fxKernel = isActive ? humpKernel(qRel, 0.8, 1.3) : 0;
    const fxAppreciationPct = shockPctPts * 2.4 * p.fxOpennessWeight * fxKernel;

    // 5. Asset price change (Tobin's q discount effect)
    const assetKernel = isActive ? humpKernel(qRel, 1.2, 1.6) : 0;
    const assetPriceDeltaPct = -shockPctPts * 3.1 * p.assetPriceWeight * assetKernel;

    // Per-channel impact on Output Gap (%)
    const rateOut =
      -shockPctPts * 0.48 * ptRatio * (isActive ? humpKernel(qRel, 3.0, 2.1) : 0);
    const creditOut =
      -shockPctPts *
      0.52 *
      p.creditChannelWeight *
      (0.35 + 0.65 * ptRatio) *
      (isActive ? humpKernel(qRel, 3.8, 2.4) : 0);
    const fxOut =
      -shockPctPts * 0.34 * p.fxOpennessWeight * (isActive ? humpKernel(qRel, 2.0, 1.8) : 0);
    const assetOut =
      -shockPctPts * 0.24 * p.assetPriceWeight * (isActive ? humpKernel(qRel, 2.6, 2.0) : 0);

    const totalOut = rateOut + creditOut + fxOut + assetOut;

    // Aggregate inflation response: direct FX import pass-through (faster) + domestic output-Phillips lag (slower when sticky)
    const importPassThroughInf =
      -shockPctPts *
      0.26 *
      p.fxOpennessWeight *
      (0.5 + 0.5 * flex) *
      (isActive ? humpKernel(qRel, 2.1, 1.7) : 0);

    const domesticInfStrength =
      (0.45 * ptRatio + 0.42 * p.creditChannelWeight + 0.22 * p.assetPriceWeight) *
      (0.55 + 0.65 * flex);
    const domesticPhillipsInf =
      -shockPctPts *
      0.62 *
      domesticInfStrength *
      (isActive ? humpKernel(qRel, 4.3 + infPeakShift, 2.6) : 0);

    const totalInf = importPassThroughInf + domesticPhillipsInf;

    if (Math.abs(rateOut) > peakRateOutAbs) {
      peakRateOutAbs = Math.abs(rateOut);
      peakRateQ = q;
    }
    if (Math.abs(creditOut) > peakCreditOutAbs) {
      peakCreditOutAbs = Math.abs(creditOut);
      peakCreditQ = q;
    }
    if (Math.abs(fxOut) > peakFxOutAbs) {
      peakFxOutAbs = Math.abs(fxOut);
      peakFxQ = q;
    }
    if (Math.abs(assetOut) > peakAssetOutAbs) {
      peakAssetOutAbs = Math.abs(assetOut);
      peakAssetQ = q;
    }

    if (Math.abs(totalOut) > Math.abs(peakOutVal)) {
      peakOutVal = totalOut;
      peakOutQ = q;
    }
    if (Math.abs(totalInf) > Math.abs(peakInfVal)) {
      peakInfVal = totalInf;
      peakInfQ = q;
    }
    if (Math.abs(creditGrowthDeltaPct) > Math.abs(peakCreditVal)) {
      peakCreditVal = creditGrowthDeltaPct;
    }
    if (Math.abs(fxAppreciationPct) > Math.abs(peakFxVal)) {
      peakFxVal = fxAppreciationPct;
    }
    if (Math.abs(assetPriceDeltaPct) > Math.abs(peakAssetVal)) {
      peakAssetVal = assetPriceDeltaPct;
    }

    cumOutput += totalOut;
    cumInflation += totalInf;

    trajectory.push({
      quarter: q,
      label: `Q${q}`,
      policyRateDeltaBps: Math.round(policyActiveBps),
      retailRateDeltaBps,
      creditGrowthDeltaPct: round2(creditGrowthDeltaPct),
      fxAppreciationPct: round2(fxAppreciationPct),
      assetPriceDeltaPct: round2(assetPriceDeltaPct),
      rateOutputPct: round2(rateOut),
      creditOutputPct: round2(creditOut),
      fxOutputPct: round2(fxOut),
      assetOutputPct: round2(assetOut),
      outputGapDeltaPct: round2(totalOut),
      inflationDeltaPct: round2(totalInf),
    });
  }

  const channelAbsSum = Math.max(
    0.0001,
    peakRateOutAbs + peakCreditOutAbs + peakFxOutAbs + peakAssetOutAbs
  );

  const signOut = shockPctPts > 0 ? -1 : shockPctPts < 0 ? 1 : 0;
  const infPerChannelScale =
    Math.abs(peakOutVal) > 0.01 ? Math.abs(peakInfVal) / Math.abs(peakOutVal) : 0;

  const channelContributions: ChannelContributionSummary[] = [
    {
      key: "rate",
      label: "Kanal Suku Bunga (Cost of Capital)",
      peakQuarter: peakRateQ,
      peakOutputImpactPct: round2(signOut * peakRateOutAbs),
      peakInflationImpactPct: round2(signOut * peakRateOutAbs * infPerChannelScale * 0.9),
      shareOfTotalOutputPct: round1((peakRateOutAbs / channelAbsSum) * 100),
      speedTag: "Menengah (Q2–Q4)",
    },
    {
      key: "credit",
      label: "Kanal Kredit & Neraca Bank",
      peakQuarter: peakCreditQ,
      peakOutputImpactPct: round2(signOut * peakCreditOutAbs),
      peakInflationImpactPct: round2(signOut * peakCreditOutAbs * infPerChannelScale * 0.95),
      shareOfTotalOutputPct: round1((peakCreditOutAbs / channelAbsSum) * 100),
      speedTag: "Lambat (Q3–Q5)",
    },
    {
      key: "fx",
      label: "Kanal Nilai Tukar (UIP & Impor)",
      peakQuarter: peakFxQ,
      peakOutputImpactPct: round2(signOut * peakFxOutAbs),
      peakInflationImpactPct: round2(signOut * peakFxOutAbs * infPerChannelScale * 1.15),
      shareOfTotalOutputPct: round1((peakFxOutAbs / channelAbsSum) * 100),
      speedTag: "Cepat (Q1–Q2)",
    },
    {
      key: "asset",
      label: "Kanal Harga Aset (Tobin's q)",
      peakQuarter: peakAssetQ,
      peakOutputImpactPct: round2(signOut * peakAssetOutAbs),
      peakInflationImpactPct: round2(signOut * peakAssetOutAbs * infPerChannelScale * 0.85),
      shareOfTotalOutputPct: round1((peakAssetOutAbs / channelAbsSum) * 100),
      speedTag: "Menengah (Q2–Q4)",
    },
  ];

  const retailEnd = trajectory[trajectory.length - 1]?.retailRateDeltaBps ?? 0;
  const maxRetail = trajectory.reduce(
    (best, row) =>
      Math.abs(row.retailRateDeltaBps) > Math.abs(best)
        ? row.retailRateDeltaBps
        : best,
    retailEnd
  );
  const effectivePassThroughPct =
    Math.abs(p.policyShockBps) >= 1
      ? round1((Math.abs(maxRetail) / Math.abs(p.policyShockBps)) * 100)
      : round1(p.bankPassThroughPct);

  const outsideLagOutput = Math.max(0, peakOutQ - p.insideLagQuarters);
  const outsideLagInflation = Math.max(0, peakInfQ - p.insideLagQuarters);

  let directionLabel: MonetaryTransmissionResult["directionLabel"] = "Netral";
  if (p.policyShockBps > 0) directionLabel = "Pengetatan";
  else if (p.policyShockBps < 0) directionLabel = "Pelonggaran";

  let overshootRisk: MonetaryTransmissionResult["overshootRisk"] = "Rendah";
  if (
    Math.abs(p.policyShockBps) >= 150 &&
    (peakInfQ >= 6 || p.insideLagQuarters >= 2)
  ) {
    overshootRisk = "Tinggi";
  } else if (Math.abs(p.policyShockBps) >= 75 || peakInfQ >= 5) {
    overshootRisk = "Moderat";
  }

  const dominantChannel = [...channelContributions].sort(
    (a, b) => b.shareOfTotalOutputPct - a.shareOfTotalOutputPct
  )[0];

  const diagnosisText =
    p.policyShockBps === 0
      ? "Kejutan BI-Rate bernilai 0 bps. Geser slider kejutan kebijakan moneter untuk mengamati rambatan di keempat kanal transmisi."
      : `${directionLabel} BI-Rate sebesar ${p.policyShockBps > 0 ? "+" : ""}${p.policyShockBps} bps menular ke bunga kredit sebesar ${maxRetail > 0 ? "+" : ""}${maxRetail} bps (pass-through efektif ${effectivePassThroughPct}%). Kanal paling dominan adalah ${dominantChannel.label} (${dominantChannel.shareOfTotalOutputPct}% pangsa PDB).`;

  const overshootWarningText =
    p.policyShockBps === 0
      ? "Belum ada jeda transmisi aktif."
      : `Setelah inside lag ${p.insideLagQuarters} kuartal, dampak puncak ke PDB baru tiba pada Q${peakOutQ} (${round2(peakOutVal)}%), sedangkan puncak dampak inflasi baru tercapai pada Q${peakInfQ} (${round2(peakInfVal)}%). Menambah kejutan kebijakan baru sebelum Q${peakInfQ} berisiko menimbulkan policy overshoot (${overshootRisk}).`;

  return {
    params: p,
    directionLabel,
    retailRateEndBps: maxRetail,
    effectivePassThroughPct,
    peakCreditDeltaPct: round2(peakCreditVal),
    peakFxDeltaPct: round2(peakFxVal),
    peakAssetDeltaPct: round2(peakAssetVal),
    peakOutputDeltaPct: round2(peakOutVal),
    peakOutputQuarter: peakOutQ,
    peakInflationDeltaPct: round2(peakInfVal),
    peakInflationQuarter: peakInfQ,
    outsideLagOutputQuarters: outsideLagOutput,
    outsideLagInflationQuarters: outsideLagInflation,
    cumulativeOutputDeltaPct: round2(cumOutput),
    cumulativeInflationDeltaPct: round2(cumInflation),
    overshootRisk,
    trajectory,
    channelContributions,
    diagnosisText,
    overshootWarningText,
  };
}

export function buildPassThroughSensitivity(
  baseParams: MonetaryTransmissionParams
): TransmissionSweepPoint[] {
  const levels = [20, 35, 50, 65, 80, 95];
  return levels.map((pt) => {
    const sim = runMonetaryTransmissionSimulation({
      ...baseParams,
      bankPassThroughPct: pt,
    });
    return {
      paramValuePct: pt,
      peakOutputAbsPct: round2(Math.abs(sim.peakOutputDeltaPct)),
      peakInflationAbsPct: round2(Math.abs(sim.peakInflationDeltaPct)),
      peakInflationQuarter: sim.peakInflationQuarter,
      cumulativeSacrificePct: round2(Math.abs(sim.cumulativeOutputDeltaPct)),
    };
  });
}

export function buildStickinessSensitivity(
  baseParams: MonetaryTransmissionParams
): TransmissionSweepPoint[] {
  const levels = [20, 35, 50, 65, 80, 90];
  return levels.map((sticky) => {
    const sim = runMonetaryTransmissionSimulation({
      ...baseParams,
      priceStickinessPct: sticky,
    });
    return {
      paramValuePct: sticky,
      peakOutputAbsPct: round2(Math.abs(sim.peakOutputDeltaPct)),
      peakInflationAbsPct: round2(Math.abs(sim.peakInflationDeltaPct)),
      peakInflationQuarter: sim.peakInflationQuarter,
      cumulativeSacrificePct: round2(Math.abs(sim.cumulativeOutputDeltaPct)),
    };
  });
}

export function loadSavedTransmissionScenarios(): SavedTransmissionScenario[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_TRANSMISSION_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveTransmissionScenario(
  name: string,
  activeCase: TransmissionCaseStudy,
  params: MonetaryTransmissionParams,
  result: MonetaryTransmissionResult
): SavedTransmissionScenario[] {
  const existing = loadSavedTransmissionScenarios();
  const nextItem: SavedTransmissionScenario = {
    id: `tx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name,
    caseId: activeCase.id,
    caseLabel: activeCase.shortLabel,
    params: { ...params },
    peakOutputDeltaPct: result.peakOutputDeltaPct,
    peakOutputQuarter: result.peakOutputQuarter,
    peakInflationDeltaPct: result.peakInflationDeltaPct,
    peakInflationQuarter: result.peakInflationQuarter,
    overshootRisk: result.overshootRisk,
    createdAt: new Date().toISOString(),
  };
  const updated = [nextItem, ...existing].slice(0, 6);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(
        STORAGE_TRANSMISSION_KEY,
        JSON.stringify(updated)
      );
    } catch {
      // ignore storage errors
    }
  }
  return updated;
}

export function deleteTransmissionScenario(
  id: string
): SavedTransmissionScenario[] {
  const next = loadSavedTransmissionScenarios().filter((s) => s.id !== id);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_TRANSMISSION_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }
  return next;
}

export function clearTransmissionScenarios(): SavedTransmissionScenario[] {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(STORAGE_TRANSMISSION_KEY);
    } catch {
      // ignore storage errors
    }
  }
  return [];
}

/* ============================================================================
 * GLOBAL SUPPLY SHOCK, IMPORTED COMMODITY SURGE & BI RESPONSE SPEED MODULE
 * ========================================================================== */

export type BiResponseSpeed = "preemptive" | "normal" | "behind_curve";

export interface SupplyShockParams {
  globalCommoditySurgePct: number; // 0 - 80 % (kenaikan harga energi & komoditas impor)
  supplyChainDisruptionPct: number; // 0 - 100 % (disrupsi rantai pasok global)
  importedCostPassThroughPct: number; // 10 - 90 % (porsi biaya impor yang diteruskan ke IHK)
  secondRoundSpilloverPct: number; // 0 - 80 % (efek rambatan ekspektasi upah & inflasi inti)
  fiscalSubsidyBufferPct: number; // 0 - 60 % (peredam subsidi energi/pangan APBN)
  biResponseSpeed: BiResponseSpeed; // kecepatan respons RDG BI
  biRateBudgetBps: number; // 0 - 350 bps (total kenaikan BI-Rate respons)
}

export interface SupplyShockQuarterPoint {
  quarter: number;
  label: string;
  commodityCostPushPct: number;
  importedInflationShieldPct: number; // negatif berarti apresiasi kurs meredam inflasi impor
  secondRoundCorePct: number;
  biDemandCoolingPct: number;
  totalInflationPct: number;
  noPolicyInflationPct: number;
  outputGapPct: number;
  biRateCumulativeBps: number;
}

export interface BiSpeedBenchmarkRow {
  speed: BiResponseSpeed;
  label: string;
  reactionDelayQuarters: number;
  peakInflationPct: number;
  peakInflationQuarter: number;
  troughOutputPct: number;
  cumulativeOutputSacrificePct: number;
  peakSecondRoundPct: number;
  normalizationQuarter: number; // kuartal saat inflasi kembali <= +0.5%
  fxShieldCumulativePct: number;
}

export interface SupplyCommoditySweepPoint {
  commoditySurgePct: number;
  preemptivePeakInfPct: number;
  normalPeakInfPct: number;
  behindCurvePeakInfPct: number;
  preemptiveSacrificePct: number;
  behindCurveSacrificePct: number;
}

export interface SupplyShockPreset {
  id: string;
  label: string;
  description: string;
  params: SupplyShockParams;
}

export interface SupplyShockResult {
  params: SupplyShockParams;
  reactionDelayQuarters: number;
  peakHeadlineInflationPct: number;
  peakInflationQuarter: number;
  noPolicyPeakInflationPct: number;
  inflationSavedByBiPct: number;
  peakSecondRoundPct: number;
  troughOutputPct: number;
  troughOutputQuarter: number;
  cumulativeOutputSacrificePct: number;
  fxShieldCumulativePct: number;
  normalizationQuarter: number;
  stagflationSeverity: "Terkendali" | "Sedang" | "Berat (Stagflasi)";
  recommendedSpeed: BiResponseSpeed;
  trajectory: SupplyShockQuarterPoint[];
  speedComparison: BiSpeedBenchmarkRow[];
  policyTradeOffSummary: string;
  fxBufferSummary: string;
}

export const DEFAULT_SUPPLY_SHOCK_PARAMS: SupplyShockParams = {
  globalCommoditySurgePct: 35,
  supplyChainDisruptionPct: 45,
  importedCostPassThroughPct: 55,
  secondRoundSpilloverPct: 40,
  fiscalSubsidyBufferPct: 25,
  biResponseSpeed: "normal",
  biRateBudgetBps: 175,
};

export const SUPPLY_SHOCK_PRESETS: SupplyShockPreset[] = [
  {
    id: "oil_2022_spillover",
    label: "Lonjakan Energi & Pangan (+50%)",
    description:
      "Kenaikan tajam minyak mentah dan gandum global dengan peredam subsidi APBN 30%.",
    params: {
      globalCommoditySurgePct: 50,
      supplyChainDisruptionPct: 45,
      importedCostPassThroughPct: 60,
      secondRoundSpilloverPct: 45,
      fiscalSubsidyBufferPct: 30,
      biResponseSpeed: "normal",
      biRateBudgetBps: 200,
    },
  },
  {
    id: "supply_chain_stagflation",
    label: "Stagflasi Rantai Pasok Ekstrem",
    description:
      "Disrupsi logistik global 80% dan rambatan ekspektasi upah tinggi yang memicu dilema output vs inflasi.",
    params: {
      globalCommoditySurgePct: 60,
      supplyChainDisruptionPct: 80,
      importedCostPassThroughPct: 70,
      secondRoundSpilloverPct: 65,
      fiscalSubsidyBufferPct: 15,
      biResponseSpeed: "preemptive",
      biRateBudgetBps: 250,
    },
  },
  {
    id: "subsidy_reform_passthrough",
    label: "Penyesuaian Subsidi BBM (Pass-Through 80%)",
    description:
      "Ruang subsidi APBN sempit sehingga guncangan komoditas langsung menular ke inflasi administered & inti.",
    params: {
      globalCommoditySurgePct: 40,
      supplyChainDisruptionPct: 35,
      importedCostPassThroughPct: 80,
      secondRoundSpilloverPct: 55,
      fiscalSubsidyBufferPct: 5,
      biResponseSpeed: "preemptive",
      biRateBudgetBps: 225,
    },
  },
  {
    id: "mild_transitory_food",
    label: "Guncangan Sementara & Ringan (+15%)",
    description:
      "Kejutan harga pangan musiman dengan ekspektasi terjaga; pengetatan terlalu keras berisiko menekan PDB.",
    params: {
      globalCommoditySurgePct: 15,
      supplyChainDisruptionPct: 20,
      importedCostPassThroughPct: 40,
      secondRoundSpilloverPct: 15,
      fiscalSubsidyBufferPct: 35,
      biResponseSpeed: "normal",
      biRateBudgetBps: 75,
    },
  },
];

function speedConfig(speed: BiResponseSpeed): {
  label: string;
  delayQ: number;
  paceMult: number;
  anchoringBonus: number;
} {
  switch (speed) {
    case "preemptive":
      return {
        label: "Pre-Emptive (Cepat · Q0)",
        delayQ: 0,
        paceMult: 1.15,
        anchoringBonus: 0.62,
      };
    case "normal":
      return {
        label: "Standar RDG (Normal · Q1)",
        delayQ: 1,
        paceMult: 1.0,
        anchoringBonus: 1.0,
      };
    case "behind_curve":
      return {
        label: "Behind the Curve (Lambat · Q3)",
        delayQ: 3,
        paceMult: 0.85,
        anchoringBonus: 1.48,
      };
  }
}

function simulateSingleSupplySpeed(
  p: SupplyShockParams,
  tx: MonetaryTransmissionParams,
  speedOverride: BiResponseSpeed
): {
  trajectory: SupplyShockQuarterPoint[];
  row: BiSpeedBenchmarkRow;
  noPolicyPeakInf: number;
} {
  const cfg = speedConfig(speedOverride);
  const effectivePt = clamp(tx.bankPassThroughPct, 20, 100) / 100;
  const fxWeight = clamp(tx.fxOpennessWeight, 0, 1.5);
  const creditWeight = clamp(tx.creditChannelWeight, 0.1, 1.5);
  const sticky = clamp(tx.priceStickinessPct, 20, 90) / 100;
  const flex = 1 - sticky;

  const commNorm = p.globalCommoditySurgePct / 100;
  const supplyNorm = p.supplyChainDisruptionPct / 100;
  const importPt = p.importedCostPassThroughPct / 100;
  const subsidyDamp = 1 - p.fiscalSubsidyBufferPct / 100;
  const spillover = p.secondRoundSpilloverPct / 100;
  const ratePctPts = (p.biRateBudgetBps / 100) * cfg.paceMult;

  const trajectory: SupplyShockQuarterPoint[] = [];

  let peakInf = -Infinity;
  let peakInfQ = 0;
  let noPolicyPeakInf = 0;
  let troughOut = 0;
  let troughOutQ = 0;
  let cumSacrifice = 0;
  let peakSecondRound = 0;
  let fxShieldCum = 0;
  let normQ = 12;
  let foundPeak = false;

  for (let q = 0; q <= 12; q += 1) {
    // 1. Direct imported commodity + supply disruption inflation pulse
    const commKernel = humpKernel(q, 1.5, 1.7);
    const chainKernel = humpKernel(q, 2.2, 1.9);
    const costPush =
      commNorm * importPt * subsidyDamp * 6.2 * commKernel +
      supplyNorm * 1.65 * subsidyDamp * chainKernel;

    // 2. Exogenous output contraction from adverse supply shock (stagflation force)
    const supplyOutKernel = humpKernel(q, 2.0, 1.8);
    const supplyOutDrag =
      -(commNorm * 1.35 + supplyNorm * 2.1) * supplyOutKernel;

    // 3. Unmitigated second-round spillover (without BI action)
    const baseSecondRoundKernel = humpKernel(q, 3.6 + 1.1 * sticky, 2.1);
    const unmitigatedSecondRound =
      costPush * 0.45 * spillover +
      (commNorm * 2.4 + supplyNorm * 1.6) * spillover * baseSecondRoundKernel;

    const noPolicyInf = costPush + unmitigatedSecondRound;
    if (noPolicyInf > noPolicyPeakInf) noPolicyPeakInf = noPolicyInf;

    // 4. BI policy activation after reactionDelayQuarters
    const qPolicy = q - cfg.delayQ;
    const isPolicyActive = qPolicy >= 0 && p.biRateBudgetBps > 0;
    const ramp = isPolicyActive ? 1 - Math.exp(-(qPolicy + 0.7) / 1.15) : 0;
    const biRateCumBps = isPolicyActive
      ? Math.round(p.biRateBudgetBps * cfg.paceMult * ramp)
      : 0;

    // 5. Anchored second-round core inflation (depends on how quickly BI reacts!)
    const secondRoundCore = isPolicyActive
      ? unmitigatedSecondRound *
        (0.38 + 0.62 * cfg.anchoringBonus * Math.exp(-qPolicy * 0.16))
      : unmitigatedSecondRound * (speedOverride === "behind_curve" ? 1.28 : 1.0);

    // 6. BI Exchange Rate Shield (Rupiah appreciation lowers imported commodity inflation fast!)
    const fxShield = isPolicyActive
      ? -ratePctPts *
        0.52 *
        fxWeight *
        (0.45 + 0.55 * importPt) *
        humpKernel(qPolicy, 1.1, 1.5)
      : 0;

    // 7. BI Demand Cooling on Core Inflation (with transmission lag)
    const demandStrength =
      0.5 * effectivePt + 0.42 * creditWeight + 0.2 * clamp(tx.assetPriceWeight, 0, 1.2);
    const biDemandCooling = isPolicyActive
      ? -ratePctPts *
        0.72 *
        demandStrength *
        (0.55 + 0.6 * flex) *
        humpKernel(qPolicy, 3.5 + 1.4 * sticky, 2.3)
      : 0;

    // 8. BI Tightening Output Drag on top of Supply Shock Output Drag
    const biDemandOutDrag = isPolicyActive
      ? -ratePctPts *
        (0.44 * effectivePt + 0.45 * creditWeight * (0.4 + 0.6 * effectivePt) + 0.26 * fxWeight) *
        humpKernel(qPolicy, 2.8, 2.0)
      : 0;

    const totalInf = Math.max(
      -0.5,
      costPush + secondRoundCore + fxShield + biDemandCooling
    );
    const totalOut = supplyOutDrag + biDemandOutDrag;

    if (totalInf > peakInf) {
      peakInf = totalInf;
      peakInfQ = q;
      foundPeak = true;
    }
    if (totalOut < troughOut) {
      troughOut = totalOut;
      troughOutQ = q;
    }
    if (secondRoundCore > peakSecondRound) {
      peakSecondRound = secondRoundCore;
    }

    cumSacrifice += Math.abs(Math.min(0, totalOut));
    fxShieldCum += Math.abs(Math.min(0, fxShield));

    if (foundPeak && q > peakInfQ && totalInf <= 0.5 && normQ === 12) {
      normQ = q;
    }

    trajectory.push({
      quarter: q,
      label: `Q${q}`,
      commodityCostPushPct: round2(costPush),
      importedInflationShieldPct: round2(fxShield),
      secondRoundCorePct: round2(secondRoundCore),
      biDemandCoolingPct: round2(biDemandCooling),
      totalInflationPct: round2(totalInf),
      noPolicyInflationPct: round2(noPolicyInf),
      outputGapPct: round2(totalOut),
      biRateCumulativeBps: biRateCumBps,
    });
  }

  return {
    trajectory,
    noPolicyPeakInf,
    row: {
      speed: speedOverride,
      label: cfg.label,
      reactionDelayQuarters: cfg.delayQ,
      peakInflationPct: round2(Math.max(0, peakInf)),
      peakInflationQuarter: peakInfQ,
      troughOutputPct: round2(troughOut),
      cumulativeOutputSacrificePct: round2(cumSacrifice),
      peakSecondRoundPct: round2(peakSecondRound),
      normalizationQuarter: normQ,
      fxShieldCumulativePct: round2(fxShieldCum),
    },
  };
}

export function runSupplyShockSimulation(
  input: SupplyShockParams,
  txInput: MonetaryTransmissionParams = DEFAULT_TRANSMISSION_PARAMS
): SupplyShockResult {
  const p: SupplyShockParams = {
    globalCommoditySurgePct: clamp(input.globalCommoditySurgePct, 0, 80),
    supplyChainDisruptionPct: clamp(input.supplyChainDisruptionPct, 0, 100),
    importedCostPassThroughPct: clamp(input.importedCostPassThroughPct, 10, 90),
    secondRoundSpilloverPct: clamp(input.secondRoundSpilloverPct, 0, 80),
    fiscalSubsidyBufferPct: clamp(input.fiscalSubsidyBufferPct, 0, 60),
    biResponseSpeed: input.biResponseSpeed,
    biRateBudgetBps: clamp(input.biRateBudgetBps, 0, 350),
  };

  const pre = simulateSingleSupplySpeed(p, txInput, "preemptive");
  const norm = simulateSingleSupplySpeed(p, txInput, "normal");
  const late = simulateSingleSupplySpeed(p, txInput, "behind_curve");

  const activeSim =
    p.biResponseSpeed === "preemptive"
      ? pre
      : p.biResponseSpeed === "normal"
        ? norm
        : late;

  const troughRow = activeSim.trajectory.reduce(
    (best, r) => (r.outputGapPct < best.outputGapPct ? r : best),
    activeSim.trajectory[0]
  );

  let stagflationSeverity: SupplyShockResult["stagflationSeverity"] =
    "Terkendali";
  if (
    activeSim.row.peakInflationPct >= 2.8 &&
    activeSim.row.troughOutputPct <= -2.0
  ) {
    stagflationSeverity = "Berat (Stagflasi)";
  } else if (
    activeSim.row.peakInflationPct >= 1.4 ||
    activeSim.row.troughOutputPct <= -1.2
  ) {
    stagflationSeverity = "Sedang";
  }

  // Recommend pre-emptive if second-round spillover or commodity surge is high, else normal
  const recommendedSpeed: BiResponseSpeed =
    p.secondRoundSpilloverPct >= 35 ||
    p.globalCommoditySurgePct >= 35 ||
    p.importedCostPassThroughPct >= 60
      ? "preemptive"
      : "normal";

  const inflationSaved = Math.max(
    0,
    round2(activeSim.noPolicyPeakInf - activeSim.row.peakInflationPct)
  );

  const speedName = speedConfig(p.biResponseSpeed).label;
  const policyTradeOffSummary =
    p.biResponseSpeed === "behind_curve"
      ? `Dengan respons lambat (${speedName}), inflasi ekspektasi rambatan memuncak di +${activeSim.row.peakSecondRoundPct}% dan inflasi total mencapai +${activeSim.row.peakInflationPct}% (vs +${pre.row.peakInflationPct}% jika pre-emptive). Keterlambatan ini memperpanjang pemulihan hingga Q${activeSim.row.normalizationQuarter}.`
      : p.biResponseSpeed === "preemptive"
        ? `Respons cepat BI pada Q0 (${speedName}) menjangkar ekspektasi sehingga puncak inflasi tertahan di +${activeSim.row.peakInflationPct}% (hemat ${inflationSaved}% poin dibanding tanpa respons) dengan pelambatan PDB puncak ${activeSim.row.troughOutputPct}% pada Q${troughRow.quarter}.`
        : `Respons standar RDG pada Q1 (${speedName}) menekan puncak inflasi ke +${activeSim.row.peakInflationPct}% dengan kontraksi output ${activeSim.row.troughOutputPct}% pada Q${troughRow.quarter}. Jika rambatan kedua tinggi, respons pre-emptive dapat memotong puncak inflasi lebih jauh menjadi +${pre.row.peakInflationPct}%.`;

  const fxBufferSummary = `Peredam subsidi fiskal (${p.fiscalSubsidyBufferPct}%) memangkas tekanan awal biaya impor, sementara apresiasi Rupiah via kanal nilai tukar (bobot ${round2(txInput.fxOpennessWeight)}×) memberi tameng inflasi impor kumulatif sebesar −${activeSim.row.fxShieldCumulativePct}% poin.`;

  return {
    params: p,
    reactionDelayQuarters: activeSim.row.reactionDelayQuarters,
    peakHeadlineInflationPct: activeSim.row.peakInflationPct,
    peakInflationQuarter: activeSim.row.peakInflationQuarter,
    noPolicyPeakInflationPct: round2(activeSim.noPolicyPeakInf),
    inflationSavedByBiPct: inflationSaved,
    peakSecondRoundPct: activeSim.row.peakSecondRoundPct,
    troughOutputPct: activeSim.row.troughOutputPct,
    troughOutputQuarter: troughRow.quarter,
    cumulativeOutputSacrificePct: activeSim.row.cumulativeOutputSacrificePct,
    fxShieldCumulativePct: activeSim.row.fxShieldCumulativePct,
    normalizationQuarter: activeSim.row.normalizationQuarter,
    stagflationSeverity,
    recommendedSpeed,
    trajectory: activeSim.trajectory,
    speedComparison: [pre.row, norm.row, late.row],
    policyTradeOffSummary,
    fxBufferSummary,
  };
}

export function buildCommoditySurgeSweep(
  baseSupply: SupplyShockParams,
  txInput: MonetaryTransmissionParams = DEFAULT_TRANSMISSION_PARAMS
): SupplyCommoditySweepPoint[] {
  const levels = [10, 25, 40, 55, 70, 80];
  return levels.map((surge) => {
    const simPre = simulateSingleSupplySpeed(
      { ...baseSupply, globalCommoditySurgePct: surge },
      txInput,
      "preemptive"
    );
    const simNorm = simulateSingleSupplySpeed(
      { ...baseSupply, globalCommoditySurgePct: surge },
      txInput,
      "normal"
    );
    const simLate = simulateSingleSupplySpeed(
      { ...baseSupply, globalCommoditySurgePct: surge },
      txInput,
      "behind_curve"
    );
    return {
      commoditySurgePct: surge,
      preemptivePeakInfPct: simPre.row.peakInflationPct,
      normalPeakInfPct: simNorm.row.peakInflationPct,
      behindCurvePeakInfPct: simLate.row.peakInflationPct,
      preemptiveSacrificePct: simPre.row.cumulativeOutputSacrificePct,
      behindCurveSacrificePct: simLate.row.cumulativeOutputSacrificePct,
    };
  });
}

