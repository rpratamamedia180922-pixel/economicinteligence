export interface TaxAmnestyParams {
  undeclaredAssetPoolTrillion: number; // 1500 - 8000 Rp T potensi harta belum terlapor
  amnestyPenaltyRatePct: number; // 1 - 15 % tarif uang tebusan / pengampunan
  declarationParticipationPct: number; // 5 - 70 % partisipasi deklarasi dasar
  expectedRepeatAmnestyProbPct: number; // 0 - 85 % ekspektasi wajib pajak atas amnesty berulang
  baselineCompliancePct: number; // 45 - 88 % kepatuhan sukarela awal
  complianceElasticityToMoralHazard: number; // 0.1 - 1.2 elastisitas erosi kepatuhan thd moral hazard
  postAmnestyAuditStrengthPct: number; // 20 - 95 % efektivitas audit & integrasi data (Coretax/AEoI)
  normalEffectiveTaxRatePct: number; // 12 - 30 % tarif PPh normal atas basis penghasilan
  horizonYears: number; // 5 - 15 tahun horizon evaluasi trade-off
}

export type AmnestyHealthRating =
  | "Net Positif (Basis Meluas)"
  | "Impas (Trade-off Seimbang)"
  | "Erosi Kepatuhan (Moral Hazard)";

export interface TaxAmnestyYearPoint {
  year: number;
  label: string;
  complianceRatePct: number;
  baselineRegularTaxTrillion: number;
  amnestyTotalRevenueTrillion: number;
  ransomComponentTrillion: number;
  annualNetDifferenceTrillion: number;
  cumulativeNetDifferenceTrillion: number;
}

export interface TaxAmnestySweepPoint {
  paramValuePct: number;
  year1RansomTrillion: number;
  terminalCompliancePct: number;
  cumulativeNetFiscalTrillion: number;
}

export interface TaxAmnestyBenchmark {
  id:
    | "no_amnesty"
    | "weak_audit_amnesty"
    | "credible_coretax_amnesty"
    | "serial_amnesty";
  label: string;
  year1RansomTrillion: number;
  terminalCompliancePct: number;
  cumulativeNetFiscalTrillion: number;
  rating: AmnestyHealthRating;
}

export interface TaxAmnestyPreset {
  id: string;
  label: string;
  description: string;
  params: TaxAmnestyParams;
}

export interface TaxAmnestyCaseStudy {
  id: string;
  shortLabel: string;
  episode: string;
  categoryTag: "Indonesia (APBN)" | "Ilustrasi Teori Klasik";
  period: string;
  contextSummary: string;
  fiscalLesson: string;
  params: TaxAmnestyParams;
}

export interface SavedTaxAmnestyScenario {
  id: string;
  name: string;
  caseId: string;
  caseLabel: string;
  params: TaxAmnestyParams;
  year1RansomRevenueTrillion: number;
  terminalCompliancePct: number;
  cumulativeNetFiscalTrillion: number;
  healthRating: AmnestyHealthRating;
  createdAt: string;
}

export interface TaxAmnestyResult {
  params: TaxAmnestyParams;
  effectiveParticipationPct: number;
  declaredAssetTrillion: number;
  year1RansomRevenueTrillion: number;
  moralHazardDropPct: number;
  baseExpansionGainPct: number;
  terminalCompliancePct: number;
  netComplianceChangePct: number;
  shortTermWindfallTrillion: number;
  longTermComplianceDeltaTrillion: number;
  cumulativeNetFiscalTrillion: number;
  discountedNetFiscalTrillion: number;
  paybackBreachYear: number | null; // Tahun saat kumulatif berbalik negatif akibat erosi kepatuhan
  healthRating: AmnestyHealthRating;
  trajectory: TaxAmnestyYearPoint[];
  policyBenchmarks: TaxAmnestyBenchmark[];
  diagnosisText: string;
  complianceAdviceText: string;
}

const STORAGE_TAX_AMNESTY_KEY = "ei_tax_amnesty_scenarios_v1";
const BASE_TAXABLE_INCOME_POOL_TRILLION = 7200; // Basis penghasilan tahunan potensial nasional (Rp T)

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

export const DEFAULT_TAX_AMNESTY_PARAMS: TaxAmnestyParams = {
  undeclaredAssetPoolTrillion: 4500,
  amnestyPenaltyRatePct: 3.5,
  declarationParticipationPct: 42,
  expectedRepeatAmnestyProbPct: 35,
  baselineCompliancePct: 64,
  complianceElasticityToMoralHazard: 0.55,
  postAmnestyAuditStrengthPct: 58,
  normalEffectiveTaxRatePct: 20,
  horizonYears: 10,
};

export const TAX_AMNESTY_PRESETS: TaxAmnestyPreset[] = [
  {
    id: "ri_ta_2016_baseline",
    label: "Amnesty 2016 (Tebusan 3,5% · Partisipasi Tinggi)",
    description:
      "Lonjakan uang tebusan Tahun 1 dengan basis deklarasi besar, namun risiko ekspektasi pengulangan moderat.",
    params: { ...DEFAULT_TAX_AMNESTY_PARAMS },
  },
  {
    id: "credible_one_shot_coretax",
    label: "Amnesty Kredibel 1 Kali + Coretax (Audit 88%)",
    description:
      "Komitmen tegas tanpa amnesty ulang dan integrasi data AEoI/Coretax menekan moral hazard serta memperluas basis permanen.",
    params: {
      ...DEFAULT_TAX_AMNESTY_PARAMS,
      amnestyPenaltyRatePct: 5.0,
      declarationParticipationPct: 46,
      expectedRepeatAmnestyProbPct: 8,
      postAmnestyAuditStrengthPct: 88,
      complianceElasticityToMoralHazard: 0.45,
    },
  },
  {
    id: "serial_amnesty_trap",
    label: "Jebakan Amnesty Berulang (Moral Hazard 75%)",
    description:
      "Pengulangan program dengan audit lemah membuat wajib pajak patuh menunda bayar pajak demi menunggu diskon berikutnya.",
    params: {
      ...DEFAULT_TAX_AMNESTY_PARAMS,
      amnestyPenaltyRatePct: 2.5,
      declarationParticipationPct: 30,
      expectedRepeatAmnestyProbPct: 75,
      postAmnestyAuditStrengthPct: 32,
      complianceElasticityToMoralHazard: 0.85,
    },
  },
  {
    id: "pps_2022_high_rate",
    label: "PPS Tarif Menengah (8,5%) & Audit Tinggi",
    description:
      "Tarif pengungkapan lebih tinggi menjaga keadilan horizontal, meski partisipasi awal lebih selektif.",
    params: {
      ...DEFAULT_TAX_AMNESTY_PARAMS,
      amnestyPenaltyRatePct: 8.5,
      declarationParticipationPct: 28,
      expectedRepeatAmnestyProbPct: 45,
      postAmnestyAuditStrengthPct: 76,
    },
  },
  {
    id: "pure_enforcement_no_amnesty",
    label: "Tanpa Amnesty (Penegakan & Audit Saja)",
    description:
      "Tidak memberi pengampunan tarif; mengandalkan pengawasan bertahap tanpa gangguan moral hazard.",
    params: {
      ...DEFAULT_TAX_AMNESTY_PARAMS,
      declarationParticipationPct: 5,
      amnestyPenaltyRatePct: 14,
      expectedRepeatAmnestyProbPct: 0,
      postAmnestyAuditStrengthPct: 72,
    },
  },
];

export const TAX_AMNESTY_CASE_STUDIES: TaxAmnestyCaseStudy[] = [
  {
    id: "ri_tax_amnesty_2016",
    shortLabel: "RI Tax Amnesty 2016–2017 (UU 11/2016)",
    episode: "Indonesia (APBN) — Pengampunan Pajak Jilid I",
    categoryTag: "Indonesia (APBN)",
    period: "2016–2017",
    contextSummary:
      "Indonesia menggelar Tax Amnesty dengan tarif tebusan 2%–5% yang berhasil mengungkap deklarasi harta sekitar Rp 4.884 T dan uang tebusan Rp 135 T untuk menambal shortfall APBN jangka pendek.",
    fiscalLesson:
      "Penerimaan jangka pendek sangat membantu likuiditas APBN, namun keberhasilan permanen sangat bergantung pada pengawasan pasca-amnesty agar wajib pajak tidak menganggap pengampunan akan selalu terulang.",
    params: { ...DEFAULT_TAX_AMNESTY_PARAMS },
  },
  {
    id: "ri_pps_2022_coretax",
    shortLabel: "RI PPS 2022 & Transisi Coretax / AEoI",
    episode: "Indonesia (APBN) — Program Pengungkapan Sukarela & Integrasi Data",
    categoryTag: "Indonesia (APBN)",
    period: "2022–2025",
    contextSummary:
      "Pengampunan jilid kedua hadir dengan tarif lebih tinggi (6%–18%) bersamaan dengan implementasi pertukaran data otomatis (AEoI) dan pembaruan sistem Coretax untuk mengunci perluasan basis pajak.",
    fiscalLesson:
      "Semakin sering pengampunan diberikan, elastisitas kepatuhan kian sensitif terhadap moral hazard; hanya penguatan deteksi data yang dapat membalik erosi menjadi basis pajak permanen.",
    params: {
      ...DEFAULT_TAX_AMNESTY_PARAMS,
      undeclaredAssetPoolTrillion: 3800,
      amnestyPenaltyRatePct: 8.5,
      declarationParticipationPct: 26,
      expectedRepeatAmnestyProbPct: 52,
      baselineCompliancePct: 66,
      complianceElasticityToMoralHazard: 0.65,
      postAmnestyAuditStrengthPct: 78,
      normalEffectiveTaxRatePct: 21,
      horizonYears: 10,
    },
  },
  {
    id: "andreoni_moral_hazard",
    shortLabel: "Andreoni (1991) & Alm: Moral Hazard Berulang",
    episode: "Teori Klasik Kepatuhan — Ekspektasi Pengulangan & Sucker Effect",
    categoryTag: "Ilustrasi Teori Klasik",
    period: "Teori Kepatuhan",
    contextSummary:
      "Dalam model Andreoni dan eksperimen Alm, McKee & Beck, pembayar pajak yang patuh mengurangi kepatuhannya ketika melihat pengemplak mendapat diskon besar dan mengira amnesty berikutnya akan hadir.",
    fiscalLesson:
      "Tanpa kredibilitas penegakan, kurva saldo fiskal bersih berbentuk punuk terbalik: surplus di Tahun 1 berubah menjadi kerugian kumulatif pada tahun ke-4 hingga ke-8.",
    params: {
      undeclaredAssetPoolTrillion: 4200,
      amnestyPenaltyRatePct: 2.0,
      declarationParticipationPct: 35,
      expectedRepeatAmnestyProbPct: 80,
      baselineCompliancePct: 70,
      complianceElasticityToMoralHazard: 0.9,
      postAmnestyAuditStrengthPct: 28,
      normalEffectiveTaxRatePct: 22,
      horizonYears: 12,
    },
  },
  {
    id: "ireland_1988_credible_shock",
    shortLabel: "Irlandia 1988: Amnesty Satu Kali + Sanksi Keras",
    episode: "Studi Komparatif Klasik — Pengampunan Kredibel Disertai Penegakan",
    categoryTag: "Ilustrasi Teori Klasik",
    period: "1988 / Komparatif",
    contextSummary:
      "Ketika otoritas berhasil meyakinkan publik bahwa amnesty hanya berlaku satu kali sebelum publikasi daftar penunggak dan audit intensif, wajib pajak memilih masuk ke sistem formal secara permanen.",
    fiscalLesson:
      "Kombinasi probabilitas pengulangan mendekati nol dan audit kuat di atas 85% menjadikan trade-off jangka panjang positif secara berkelanjutan.",
    params: {
      undeclaredAssetPoolTrillion: 4000,
      amnestyPenaltyRatePct: 5.5,
      declarationParticipationPct: 52,
      expectedRepeatAmnestyProbPct: 5,
      baselineCompliancePct: 62,
      complianceElasticityToMoralHazard: 0.45,
      postAmnestyAuditStrengthPct: 90,
      normalEffectiveTaxRatePct: 22,
      horizonYears: 12,
    },
  },
];

function sanitizeParams(input: TaxAmnestyParams): TaxAmnestyParams {
  return {
    undeclaredAssetPoolTrillion: clamp(
      input.undeclaredAssetPoolTrillion,
      1500,
      8000
    ),
    amnestyPenaltyRatePct: clamp(input.amnestyPenaltyRatePct, 1, 15),
    declarationParticipationPct: clamp(input.declarationParticipationPct, 5, 70),
    expectedRepeatAmnestyProbPct: clamp(
      input.expectedRepeatAmnestyProbPct,
      0,
      85
    ),
    baselineCompliancePct: clamp(input.baselineCompliancePct, 45, 88),
    complianceElasticityToMoralHazard: clamp(
      input.complianceElasticityToMoralHazard,
      0.1,
      1.2
    ),
    postAmnestyAuditStrengthPct: clamp(input.postAmnestyAuditStrengthPct, 20, 95),
    normalEffectiveTaxRatePct: clamp(input.normalEffectiveTaxRatePct, 12, 30),
    horizonYears: Math.round(clamp(input.horizonYears, 5, 15)),
  };
}

function runRawAmnesty(p: TaxAmnestyParams): TaxAmnestyResult {
  const s = sanitizeParams(p);

  // Higher penalty rate dampens effective participation (Laffer participation response),
  // whereas stronger post-amnesty audit threatens non-participants and nudges disclosure.
  const rateDisincentive = Math.max(
    0.3,
    1 - Math.max(0, s.amnestyPenaltyRatePct - 3.5) * 0.048
  );
  const auditNudge = 0.85 + (s.postAmnestyAuditStrengthPct / 100) * 0.3;
  const effectiveParticipationPct = clamp(
    s.declarationParticipationPct * rateDisincentive * auditNudge,
    3,
    82
  );

  const declaredAssetTrillion =
    s.undeclaredAssetPoolTrillion * (effectiveParticipationPct / 100);
  const year1RansomRevenueTrillion =
    declaredAssetTrillion * (s.amnestyPenaltyRatePct / 100);

  // Moral hazard erosion: triggered by expected repeat amnesty & perceived unfair discount
  // relative to normal ETR, amplified by compliance elasticity.
  const discountUnfairness = clamp(
    (s.normalEffectiveTaxRatePct - s.amnestyPenaltyRatePct) /
      Math.max(5, s.normalEffectiveTaxRatePct),
    0.1,
    0.95
  );
  const auditDeterrence = 1 - (s.postAmnestyAuditStrengthPct / 100) * 0.42;

  const moralHazardDropPct =
    16.5 *
    (s.expectedRepeatAmnestyProbPct / 100) *
    s.complianceElasticityToMoralHazard *
    (0.55 + 0.45 * discountUnfairness) *
    auditDeterrence;

  // Base expansion from newly registered taxpayers caught in Coretax/AEoI after disclosing
  const baseExpansionGainPct =
    (effectiveParticipationPct / 100) *
    (s.postAmnestyAuditStrengthPct / 100) *
    14.0;

  const netComplianceShiftTarget = baseExpansionGainPct - moralHazardDropPct;

  const trajectory: TaxAmnestyYearPoint[] = [];
  let cumulativeNet = 0;
  let discountedNet = 0;
  let shortTermWindfall = 0;
  let longTermComplianceDelta = 0;
  let paybackBreachYear: number | null = null;
  let terminalCompliancePct = s.baselineCompliancePct;

  const discountRate = 0.065;
  const normalTaxMultiplier = s.normalEffectiveTaxRatePct / 100;

  for (let y = 1; y <= s.horizonYears; y += 1) {
    // Baseline counterfactual: mild organic compliance improvement if audit strength > 60
    const organicBaselineCompliance = clamp(
      s.baselineCompliancePct +
        Math.max(0, (s.postAmnestyAuditStrengthPct - 60) * 0.03) * (y - 1),
      40,
      95
    );

    // Amnesty compliance dynamics: base expansion shows up quickly by Yr 2-3,
    // moral hazard erodes compliance gradually over Yr 2..N.
    const expansionPhase = 1 - Math.exp(-0.7 * y);
    const moralHazardPhase =
      y === 1 ? 0.25 : 1 - Math.exp(-0.45 * (y - 0.3));

    const amnestyCompliance = clamp(
      organicBaselineCompliance +
        baseExpansionGainPct * expansionPhase -
        moralHazardDropPct * moralHazardPhase,
      25,
      96
    );

    if (y === s.horizonYears) {
      terminalCompliancePct = amnestyCompliance;
    }

    const baselineRegularTax =
      BASE_TAXABLE_INCOME_POOL_TRILLION *
      normalTaxMultiplier *
      (organicBaselineCompliance / 100);

    // Newly declared assets generate modest ongoing income stream (4.5% yield) taxed at normal ETR
    // when enforcement captures subsequent earnings
    const newlyFormalizedIncomeStream =
      declaredAssetTrillion *
      0.045 *
      (s.postAmnestyAuditStrengthPct / 100) *
      (y === 1 ? 0.2 : 1);

    const amnestyRegularTax =
      BASE_TAXABLE_INCOME_POOL_TRILLION *
        normalTaxMultiplier *
        (amnestyCompliance / 100) +
      newlyFormalizedIncomeStream * normalTaxMultiplier;

    const ransomInYear = y === 1 ? year1RansomRevenueTrillion : 0;
    const amnestyTotal = amnestyRegularTax + ransomInYear;
    const annualDiff = amnestyTotal - baselineRegularTax;

    cumulativeNet += annualDiff;
    discountedNet += annualDiff / Math.pow(1 + discountRate, y - 1);

    if (y <= 2) {
      shortTermWindfall += annualDiff;
    } else {
      longTermComplianceDelta += annualDiff;
    }

    if (
      paybackBreachYear === null &&
      y >= 2 &&
      year1RansomRevenueTrillion > 0 &&
      cumulativeNet < 0
    ) {
      paybackBreachYear = y;
    }

    trajectory.push({
      year: y,
      label: `Thn ${y}`,
      complianceRatePct: round2(amnestyCompliance),
      baselineRegularTaxTrillion: round1(baselineRegularTax),
      amnestyTotalRevenueTrillion: round1(amnestyTotal),
      ransomComponentTrillion: round1(ransomInYear),
      annualNetDifferenceTrillion: round1(annualDiff),
      cumulativeNetDifferenceTrillion: round1(cumulativeNet),
    });
  }

  const netComplianceChangePct = terminalCompliancePct - s.baselineCompliancePct;

  let healthRating: AmnestyHealthRating = "Impas (Trade-off Seimbang)";
  if (cumulativeNet < -15 || netComplianceChangePct <= -2.5) {
    healthRating = "Erosi Kepatuhan (Moral Hazard)";
  } else if (cumulativeNet >= 60 && netComplianceChangePct >= 0.5) {
    healthRating = "Net Positif (Basis Meluas)";
  }

  const diagnosisText = `Uang tebusan Tahun 1 sebesar Rp ${round1(year1RansomRevenueTrillion)} T (dari deklarasi Rp ${round1(declaredAssetTrillion)} T) mendorong lonjakan penerimaan jangka pendek Rp ${round1(shortTermWindfall)} T. Namun sepanjang ${s.horizonYears} tahun, kepatuhan sukarela berubah menjadi ${round1(terminalCompliancePct)}% (${netComplianceChangePct >= 0 ? "+" : ""}${round1(netComplianceChangePct)}% dari awal), menghasilkan saldo fiskal bersih kumulatif ${cumulativeNet >= 0 ? "+" : "−"}Rp ${round1(Math.abs(cumulativeNet))} T.`;

  const complianceAdviceText =
    moralHazardDropPct > baseExpansionGainPct + 1.0
      ? `Peringatan Moral Hazard: ekspektasi pengampunan berulang (${s.expectedRepeatAmnestyProbPct}%) menggerus kepatuhan sukarela sebesar ${round1(moralHazardDropPct)}%, melampaui perluasan basis (+${round1(baseExpansionGainPct)}%). Penguatan integrasi data Coretax/AEoI di atas 80% dan komitmen tegas tanpa amnesty lanjutan diperlukan agar surplus Tahun 1 tidak terhapus.`
      : `Sinergi perluasan basis (+${round1(baseExpansionGainPct)}%) dengan penegakan data (${s.postAmnestyAuditStrengthPct}%) mampu meredam efek moral hazard (−${round1(moralHazardDropPct)}%), sehingga amnesty memperluas basis pajak permanen secara net positif.`;

  return {
    params: s,
    effectiveParticipationPct: round1(effectiveParticipationPct),
    declaredAssetTrillion: round1(declaredAssetTrillion),
    year1RansomRevenueTrillion: round1(year1RansomRevenueTrillion),
    moralHazardDropPct: round2(moralHazardDropPct),
    baseExpansionGainPct: round2(baseExpansionGainPct),
    terminalCompliancePct: round2(terminalCompliancePct),
    netComplianceChangePct: round2(netComplianceChangePct),
    shortTermWindfallTrillion: round1(shortTermWindfall),
    longTermComplianceDeltaTrillion: round1(longTermComplianceDelta),
    cumulativeNetFiscalTrillion: round1(cumulativeNet),
    discountedNetFiscalTrillion: round1(discountedNet),
    paybackBreachYear,
    healthRating,
    trajectory,
    policyBenchmarks: [],
    diagnosisText,
    complianceAdviceText,
  };
}

export function runTaxAmnestySimulation(
  input: TaxAmnestyParams
): TaxAmnestyResult {
  const main = runRawAmnesty(input);
  const s = main.params;

  const mkBench = (
    id: TaxAmnestyBenchmark["id"],
    label: string,
    override: Partial<TaxAmnestyParams>
  ): TaxAmnestyBenchmark => {
    const sim = runRawAmnesty({ ...s, ...override });
    return {
      id,
      label,
      year1RansomTrillion: sim.year1RansomRevenueTrillion,
      terminalCompliancePct: sim.terminalCompliancePct,
      cumulativeNetFiscalTrillion: sim.cumulativeNetFiscalTrillion,
      rating: sim.healthRating,
    };
  };

  const policyBenchmarks: TaxAmnestyBenchmark[] = [
    mkBench("no_amnesty", "Tanpa Amnesty (Penegakan Normal)", {
      declarationParticipationPct: 5,
      amnestyPenaltyRatePct: 14,
      expectedRepeatAmnestyProbPct: 0,
    }),
    mkBench("weak_audit_amnesty", "Amnesty Tarif Rendah Tanpa Audit (35%)", {
      amnestyPenaltyRatePct: 2.5,
      postAmnestyAuditStrengthPct: 35,
      expectedRepeatAmnestyProbPct: 60,
    }),
    mkBench(
      "credible_coretax_amnesty",
      "Amnesty 1 Kali + Coretax/AEoI (88%)",
      {
        amnestyPenaltyRatePct: 5.0,
        expectedRepeatAmnestyProbPct: 8,
        postAmnestyAuditStrengthPct: 88,
      }
    ),
    mkBench("serial_amnesty", "Amnesty Berulang (Moral Hazard 75%)", {
      expectedRepeatAmnestyProbPct: 75,
      postAmnestyAuditStrengthPct: 40,
      complianceElasticityToMoralHazard: Math.max(
        0.75,
        s.complianceElasticityToMoralHazard
      ),
    }),
  ];

  return {
    ...main,
    policyBenchmarks,
  };
}

export function buildPenaltyRateSweep(
  baseParams: TaxAmnestyParams
): TaxAmnestySweepPoint[] {
  const rates = [2, 4, 6, 8, 10, 14];
  return rates.map((rate) => {
    const sim = runRawAmnesty({ ...baseParams, amnestyPenaltyRatePct: rate });
    return {
      paramValuePct: rate,
      year1RansomTrillion: sim.year1RansomRevenueTrillion,
      terminalCompliancePct: sim.terminalCompliancePct,
      cumulativeNetFiscalTrillion: sim.cumulativeNetFiscalTrillion,
    };
  });
}

export function buildMoralHazardSweep(
  baseParams: TaxAmnestyParams
): TaxAmnestySweepPoint[] {
  const probs = [0, 15, 30, 50, 70, 85];
  return probs.map((prob) => {
    const sim = runRawAmnesty({
      ...baseParams,
      expectedRepeatAmnestyProbPct: prob,
    });
    return {
      paramValuePct: prob,
      year1RansomTrillion: sim.year1RansomRevenueTrillion,
      terminalCompliancePct: sim.terminalCompliancePct,
      cumulativeNetFiscalTrillion: sim.cumulativeNetFiscalTrillion,
    };
  });
}

export function loadSavedTaxAmnestyScenarios(): SavedTaxAmnestyScenario[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_TAX_AMNESTY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveTaxAmnestyScenario(
  name: string,
  activeCase: TaxAmnestyCaseStudy,
  params: TaxAmnestyParams,
  result: TaxAmnestyResult
): SavedTaxAmnestyScenario[] {
  const existing = loadSavedTaxAmnestyScenarios();
  const nextItem: SavedTaxAmnestyScenario = {
    id: `amnesty_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name,
    caseId: activeCase.id,
    caseLabel: activeCase.shortLabel,
    params: { ...params },
    year1RansomRevenueTrillion: result.year1RansomRevenueTrillion,
    terminalCompliancePct: result.terminalCompliancePct,
    cumulativeNetFiscalTrillion: result.cumulativeNetFiscalTrillion,
    healthRating: result.healthRating,
    createdAt: new Date().toISOString(),
  };
  const updated = [nextItem, ...existing].slice(0, 6);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(
        STORAGE_TAX_AMNESTY_KEY,
        JSON.stringify(updated)
      );
    } catch {
      // ignore storage errors
    }
  }
  return updated;
}

export function deleteTaxAmnestyScenario(
  id: string
): SavedTaxAmnestyScenario[] {
  const next = loadSavedTaxAmnestyScenarios().filter((s) => s.id !== id);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(
        STORAGE_TAX_AMNESTY_KEY,
        JSON.stringify(next)
      );
    } catch {
      // ignore storage errors
    }
  }
  return next;
}

export function clearTaxAmnestyScenarios(): SavedTaxAmnestyScenario[] {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(STORAGE_TAX_AMNESTY_KEY);
    } catch {
      // ignore storage errors
    }
  }
  return [];
}
