export interface TaxExpenditureParams {
  gdpTrillion: number; // 18000 - 30000 Rp T PDB nominal (acuan RI ~Rp 22.500 T)
  baselineTaxRatioPct: number; // 9.0 - 16.0 % PDB penerimaan pajak potensial sebelum belanja pajak
  vatExemptionTrillion: number; // 80 - 320 Rp T pembebasan PPN (kebutuhan pokok, PPN DTP, pendidikan/kesehatan)
  citAllowanceAndUmkmTrillion: number; // 30 - 180 Rp T fasilitas PPh Badan, Supertax R&D/Vokasi & PPh Final UMKM
  customsAndKekTrillion: number; // 15 - 100 Rp T bea masuk DTP, pembebasan BM & insentif KEK/hilirisasi
  targetedCreditsTrillion: number; // 10 - 90 Rp T PPh 21 DTP padat karya & kredit transisi hijau
  targetingPrecisionPct: number; // 25 - 92 % ketepatan sasaran penerima (menekan deadweight/redundansi)
  sectoralMultiplier: number; // 0.8 - 2.6 x pengganda nilai tambah PDB sektor strategis
  sunsetReviewStrictnessPct: number; // 10 - 95 % ketegasan evaluasi berkala & penghapusan fasilitas usang
}

export type TaxExpEffectivenessRating =
  | "Efektif (Multiplier Tinggi)"
  | "Moderat (Perlu Penajaman)"
  | "Tidak Efektif (Bocor / Sunset Review)";

export interface TaxExpInstrumentBreakdown {
  id: "vat" | "cit_umkm" | "customs_kek" | "credits";
  label: string;
  grossCostTrillion: number;
  redundancyLeakageTrillion: number;
  inducedTaxRecoveryTrillion: number;
  netFiscalCostTrillion: number;
  gdpValueAddedTrillion: number;
  benefitToCostRatio: number;
}

export interface TaxExpYearPoint {
  year: number;
  label: string;
  grossExpenditureTrillion: number;
  inducedRecoveryTrillion: number;
  netFiscalDrainTrillion: number;
  effectiveTaxRatioPct: number;
}

export interface TaxExpStrategyBenchmark {
  id: "blanket_status_quo" | "sunset_targeted" | "performance_credit" | "on_budget_subsidy";
  label: string;
  grossCostTrillion: number;
  recoveryPct: number;
  netFiscalDrainTrillion: number;
  gdpGainTrillion: number;
  benefitToCostRatio: number;
}

export interface TaxExpSweepPoint {
  paramValue: number;
  grossPctGdp: number;
  recoveryPct: number;
  benefitToCostRatio: number;
  effectiveTaxRatioPct: number;
}

export interface TaxExpPreset {
  id: string;
  label: string;
  description: string;
  params: TaxExpenditureParams;
}

export interface TaxExpCaseStudy {
  id: string;
  shortLabel: string;
  episode: string;
  categoryTag: "Indonesia (APBN)" | "Ilustrasi Teori Klasik";
  period: string;
  contextSummary: string;
  fiscalLesson: string;
  params: TaxExpenditureParams;
}

export interface SavedTaxExpScenario {
  id: string;
  name: string;
  caseId: string;
  caseLabel: string;
  params: TaxExpenditureParams;
  grossTaxExpTrillion: number;
  grossTaxExpPctGdp: number;
  revenueRecoveryPct: number;
  benefitToCostRatio: number;
  effectivenessRating: TaxExpEffectivenessRating;
  createdAt: string;
}

export interface TaxExpenditureResult {
  params: TaxExpenditureParams;
  grossTaxExpTrillion: number;
  grossTaxExpPctGdp: number;
  grossShareOfPotentialTaxPct: number;
  totalLeakageTrillion: number;
  totalInducedRecoveryTrillion: number;
  revenueRecoveryPct: number;
  netFiscalDrainTrillion: number;
  effectiveTaxRatioPct: number;
  totalGdpValueAddedTrillion: number;
  benefitToCostRatio: number; // (Induced Tax Recovery + Weighted GDP Value-Added Fiscal Yield) / Gross Tax Exp
  effectivenessRating: TaxExpEffectivenessRating;
  instrumentBreakdown: TaxExpInstrumentBreakdown[];
  trajectory: TaxExpYearPoint[];
  strategyBenchmarks: TaxExpStrategyBenchmark[];
  diagnosisText: string;
  sunsetAdviceText: string;
}

const STORAGE_TAX_EXP_KEY = "ei_tax_expenditure_scenarios_v1";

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

export const DEFAULT_TAX_EXPENDITURE_PARAMS: TaxExpenditureParams = {
  gdpTrillion: 22500,
  baselineTaxRatioPct: 12.2,
  vatExemptionTrillion: 215,
  citAllowanceAndUmkmTrillion: 92,
  customsAndKekTrillion: 42,
  targetedCreditsTrillion: 28,
  targetingPrecisionPct: 54,
  sectoralMultiplier: 1.55,
  sunsetReviewStrictnessPct: 45,
};

export const TAX_EXPENDITURE_PRESETS: TaxExpPreset[] = [
  {
    id: "ri_apbn_baseline",
    label: "Belanja Perpajakan APBN (Rp 377 T / 1,68% PDB)",
    description:
      "Komposisi mendekati Laporan Belanja Perpajakan Kemenkeu yang didominasi pengecualian PPN dan fasilitas UMKM/PPh.",
    params: { ...DEFAULT_TAX_EXPENDITURE_PARAMS },
  },
  {
    id: "targeted_strategic_sunset",
    label: "Reformasi Sunset Clause & Penajaman Sasaran (80%)",
    description:
      "Memangkas pengecualian PPN yang bocor ke kelompok mampu dan mengikat fasilitas sektor strategis pada target kinerja.",
    params: {
      ...DEFAULT_TAX_EXPENDITURE_PARAMS,
      vatExemptionTrillion: 145,
      citAllowanceAndUmkmTrillion: 80,
      targetedCreditsTrillion: 52,
      targetingPrecisionPct: 80,
      sectoralMultiplier: 1.95,
      sunsetReviewStrictnessPct: 85,
    },
  },
  {
    id: "ev_green_rd_push",
    label: "Supertax R&D, Vokasi & Kredit Industri Hijau",
    description:
      "Menggeser belanja pajak menuju supertax deduction 200–300% dan kredit padat karya/EV dengan multiplier tinggi.",
    params: {
      ...DEFAULT_TAX_EXPENDITURE_PARAMS,
      vatExemptionTrillion: 170,
      citAllowanceAndUmkmTrillion: 115,
      customsAndKekTrillion: 58,
      targetedCreditsTrillion: 65,
      targetingPrecisionPct: 72,
      sectoralMultiplier: 2.15,
      sunsetReviewStrictnessPct: 70,
    },
  },
  {
    id: "broad_vat_leakage",
    label: "Obral Pengecualian PPN & Pembengkakan DTP",
    description:
      "Perluasan daftar bebas PPN tanpa kriteria sasaran menggerus rasio pajak neto dengan pemulihan fiskal rendah.",
    params: {
      ...DEFAULT_TAX_EXPENDITURE_PARAMS,
      vatExemptionTrillion: 300,
      citAllowanceAndUmkmTrillion: 130,
      targetingPrecisionPct: 32,
      sectoralMultiplier: 1.05,
      sunsetReviewStrictnessPct: 18,
    },
  },
  {
    id: "lean_tax_base_broadening",
    label: "Perluasan Basis Ketat (Tax Exp < 1% PDB)",
    description:
      "Menghapus sebagian besar pengecualian historis untuk menaikkan tax ratio efektif di atas 11,3% PDB.",
    params: {
      ...DEFAULT_TAX_EXPENDITURE_PARAMS,
      vatExemptionTrillion: 105,
      citAllowanceAndUmkmTrillion: 48,
      customsAndKekTrillion: 22,
      targetedCreditsTrillion: 25,
      targetingPrecisionPct: 84,
      sectoralMultiplier: 1.85,
      sunsetReviewStrictnessPct: 90,
    },
  },
];

export const TAX_EXPENDITURE_CASE_STUDIES: TaxExpCaseStudy[] = [
  {
    id: "ri_bkf_tax_exp_report",
    shortLabel: "RI Kemenkeu: Laporan Belanja Perpajakan (1,6%–1,7% PDB)",
    episode: "Indonesia (APBN) — Evaluasi Tax Expenditure PPN, PPh & Bea Masuk",
    categoryTag: "Indonesia (APBN)",
    period: "2023–2025",
    contextSummary:
      "Kemenkeu mencatat nilai belanja perpajakan Indonesia menembus Rp 360–380 T per tahun (~1,6%–1,7% PDB), di mana lebih dari separuhnya berasal dari fasilitas dan pengecualian PPN serta keringanan UMKM.",
    fiscalLesson:
      "Karena nilainya melampaui anggaran banyak kementerian, belanja perpajakan tanpa evaluasi masa berakhir (sunset clause) dapat menggerus tax ratio neto secara diam-diam.",
    params: { ...DEFAULT_TAX_EXPENDITURE_PARAMS },
  },
  {
    id: "ri_supertax_ppndtp_strategic",
    shortLabel: "RI Insentif Sektor Strategis: PPN DTP, KEK & Supertax R&D",
    episode: "Indonesia (APBN) — Pergeseran ke Insentif Berbasis Output & Rantai Pasok",
    categoryTag: "Indonesia (APBN)",
    period: "2020–2025",
    contextSummary:
      "Selain pembebasan PPN bahan pokok, pemerintah menggunakan PPN DTP perumahan/EV, kawasan ekonomi khusus (KEK), dan supertax deduction vokasi-R&D untuk menjaga daya beli serta mendorong industrialisasi.",
    fiscalLesson:
      "Insentif berbasis kinerja atau kredit pajak tertarget menghasilkan pengganda PDB dan pajak sekunder (PPh 21/PPN hilir) jauh lebih tinggi dibanding pengecualian umum.",
    params: {
      ...DEFAULT_TAX_EXPENDITURE_PARAMS,
      vatExemptionTrillion: 165,
      citAllowanceAndUmkmTrillion: 108,
      customsAndKekTrillion: 60,
      targetedCreditsTrillion: 56,
      targetingPrecisionPct: 74,
      sectoralMultiplier: 2.05,
      sunsetReviewStrictnessPct: 72,
    },
  },
  {
    id: "surrey_tax_exp_budget",
    shortLabel: "Stanley Surrey (1973): Anggaran Belanja Pajak Tersembunyi",
    episode: "Teori Klasik Keuangan Publik — Transparansi & Equivalency Belanja APBN",
    categoryTag: "Ilustrasi Teori Klasik",
    period: "1973 / Klasik",
    contextSummary:
      "Stanley Surrey merumuskan bahwa setiap pengecualian dan kredit pajak hakikatnya adalah belanja pemerintah yang disalurkan melalui sistem pajak tanpa melewati pengawasan ketat pagu APBN tahunan.",
    fiscalLesson:
      "Fasilitas pajak yang tidak efisien bersifat regresif jika dinikmati kelompok berpenghasilan tinggi; sering kali subsidi langsung (on-budget) lebih tepat sasaran.",
    params: {
      gdpTrillion: 22500,
      baselineTaxRatioPct: 13.0,
      vatExemptionTrillion: 250,
      citAllowanceAndUmkmTrillion: 110,
      customsAndKekTrillion: 45,
      targetedCreditsTrillion: 20,
      targetingPrecisionPct: 38,
      sectoralMultiplier: 1.15,
      sunsetReviewStrictnessPct: 22,
    },
  },
  {
    id: "imf_oecd_sunset_reform",
    shortLabel: "Reformasi IMF/OECD: Sunset Clause & Tax Credit Terukur",
    episode: "Teori Klasik Tata Kelola Fiskal — Audit Manfaat-Biaya Fasilitas Pajak",
    categoryTag: "Ilustrasi Teori Klasik",
    period: "Standar Internasional",
    contextSummary:
      "Praktik terbaik OECD & IMF mewajibkan sunset clause 3–5 tahun, pelaporan terbuka penerima insentif besar, serta konversi pembebasan pasif menjadi kredit investasi berbasis penciptaan kerja dan aset riil.",
    fiscalLesson:
      "Ketegasan sunset review di atas 80% memangkas kebocoran deadweight loss dan menjaga efektivitas penerimaan negara bersih tetap tinggi.",
    params: {
      gdpTrillion: 22500,
      baselineTaxRatioPct: 12.8,
      vatExemptionTrillion: 130,
      citAllowanceAndUmkmTrillion: 75,
      customsAndKekTrillion: 38,
      targetedCreditsTrillion: 60,
      targetingPrecisionPct: 83,
      sectoralMultiplier: 2.0,
      sunsetReviewStrictnessPct: 88,
    },
  },
];

function sanitizeParams(input: TaxExpenditureParams): TaxExpenditureParams {
  return {
    gdpTrillion: clamp(input.gdpTrillion, 18000, 30000),
    baselineTaxRatioPct: clamp(input.baselineTaxRatioPct, 9.0, 16.0),
    vatExemptionTrillion: clamp(input.vatExemptionTrillion, 80, 320),
    citAllowanceAndUmkmTrillion: clamp(input.citAllowanceAndUmkmTrillion, 30, 180),
    customsAndKekTrillion: clamp(input.customsAndKekTrillion, 15, 100),
    targetedCreditsTrillion: clamp(input.targetedCreditsTrillion, 10, 90),
    targetingPrecisionPct: clamp(input.targetingPrecisionPct, 25, 92),
    sectoralMultiplier: clamp(input.sectoralMultiplier, 0.8, 2.6),
    sunsetReviewStrictnessPct: clamp(input.sunsetReviewStrictnessPct, 10, 95),
  };
}

function runRawTaxExpenditure(p: TaxExpenditureParams): {
  grossTaxExpTrillion: number;
  grossTaxExpPctGdp: number;
  grossShareOfPotentialTaxPct: number;
  totalLeakageTrillion: number;
  totalInducedRecoveryTrillion: number;
  revenueRecoveryPct: number;
  netFiscalDrainTrillion: number;
  effectiveTaxRatioPct: number;
  totalGdpValueAddedTrillion: number;
  benefitToCostRatio: number;
  effectivenessRating: TaxExpEffectivenessRating;
  instrumentBreakdown: TaxExpInstrumentBreakdown[];
} {
  const s = sanitizeParams(p);
  const precision = s.targetingPrecisionPct / 100;
  const sunsetFactor = s.sunsetReviewStrictnessPct / 100;

  // Instrument-specific intrinsic effectiveness profiles (VAT broad exemptions leak more; targeted credits/KEK have stronger supply-chain multipliers)
  const specs: Array<{
    id: TaxExpInstrumentBreakdown["id"];
    label: string;
    gross: number;
    basePrecisionAdj: number;
    multiplierWeight: number;
    fiscalYieldRate: number;
  }> = [
    {
      id: "vat",
      label: "Pembebasan & DTP PPN",
      gross: s.vatExemptionTrillion,
      basePrecisionAdj: 0.72,
      multiplierWeight: 0.78,
      fiscalYieldRate: 0.145,
    },
    {
      id: "cit_umkm",
      label: "PPh Badan, Supertax R&D & UMKM",
      gross: s.citAllowanceAndUmkmTrillion,
      basePrecisionAdj: 0.96,
      multiplierWeight: 1.08,
      fiscalYieldRate: 0.185,
    },
    {
      id: "customs_kek",
      label: "Bea Masuk DTP & Kawasan Ekonomi (KEK)",
      gross: s.customsAndKekTrillion,
      basePrecisionAdj: 1.05,
      multiplierWeight: 1.24,
      fiscalYieldRate: 0.21,
    },
    {
      id: "credits",
      label: "Kredit Pajak & PPh 21 DTP Strategis",
      gross: s.targetedCreditsTrillion,
      basePrecisionAdj: 1.12,
      multiplierWeight: 1.32,
      fiscalYieldRate: 0.225,
    },
  ];

  let grossTotal = 0;
  let totalLeakage = 0;
  let totalRecovery = 0;
  let totalGdpAdded = 0;

  const instrumentBreakdown: TaxExpInstrumentBreakdown[] = specs.map((sp) => {
    const effTargeting = clamp(
      precision * sp.basePrecisionAdj * (0.85 + 0.22 * sunsetFactor),
      0.18,
      0.95
    );
    const leakage = sp.gross * (1 - effTargeting);
    const productiveShare = sp.gross - leakage;

    const gdpAdded =
      productiveShare * s.sectoralMultiplier * sp.multiplierWeight;
    const inducedRecovery =
      gdpAdded * sp.fiscalYieldRate * (0.85 + 0.25 * sunsetFactor);
    const netCost = Math.max(0, sp.gross - inducedRecovery);
    const bcr = sp.gross > 0 ? (inducedRecovery + gdpAdded * 0.24) / sp.gross : 0;

    grossTotal += sp.gross;
    totalLeakage += leakage;
    totalRecovery += inducedRecovery;
    totalGdpAdded += gdpAdded;

    return {
      id: sp.id,
      label: sp.label,
      grossCostTrillion: round1(sp.gross),
      redundancyLeakageTrillion: round1(leakage),
      inducedTaxRecoveryTrillion: round1(inducedRecovery),
      netFiscalCostTrillion: round1(netCost),
      gdpValueAddedTrillion: round1(gdpAdded),
      benefitToCostRatio: round2(bcr),
    };
  });

  const potentialTaxTrillion = s.gdpTrillion * (s.baselineTaxRatioPct / 100);
  const netDrain = grossTotal - totalRecovery;
  const effectiveTaxTrillion = Math.max(0, potentialTaxTrillion - netDrain);
  const effectiveTaxRatioPct = (effectiveTaxTrillion / s.gdpTrillion) * 100;

  const grossPctGdp = (grossTotal / s.gdpTrillion) * 100;
  const grossShareOfPotentialTaxPct =
    potentialTaxTrillion > 0 ? (grossTotal / potentialTaxTrillion) * 100 : 0;
  const revenueRecoveryPct =
    grossTotal > 0 ? (totalRecovery / grossTotal) * 100 : 0;
  const benefitToCostRatio =
    grossTotal > 0 ? (totalRecovery + totalGdpAdded * 0.24) / grossTotal : 0;

  let effectivenessRating: TaxExpEffectivenessRating =
    "Moderat (Perlu Penajaman)";
  if (
    benefitToCostRatio >= 0.62 &&
    revenueRecoveryPct >= 25 &&
    totalLeakage / grossTotal <= 0.4
  ) {
    effectivenessRating = "Efektif (Multiplier Tinggi)";
  } else if (
    benefitToCostRatio < 0.36 ||
    revenueRecoveryPct < 14 ||
    totalLeakage / grossTotal >= 0.58
  ) {
    effectivenessRating = "Tidak Efektif (Bocor / Sunset Review)";
  }

  return {
    grossTaxExpTrillion: round1(grossTotal),
    grossTaxExpPctGdp: round2(grossPctGdp),
    grossShareOfPotentialTaxPct: round1(grossShareOfPotentialTaxPct),
    totalLeakageTrillion: round1(totalLeakage),
    totalInducedRecoveryTrillion: round1(totalRecovery),
    revenueRecoveryPct: round1(revenueRecoveryPct),
    netFiscalDrainTrillion: round1(netDrain),
    effectiveTaxRatioPct: round2(effectiveTaxRatioPct),
    totalGdpValueAddedTrillion: round1(totalGdpAdded),
    benefitToCostRatio: round2(benefitToCostRatio),
    effectivenessRating,
    instrumentBreakdown,
  };
}

export function runTaxExpenditureSimulation(
  input: TaxExpenditureParams
): TaxExpenditureResult {
  const s = sanitizeParams(input);
  const core = runRawTaxExpenditure(s);

  // 5-year projection showing effect of sunset review pruning inefficient legacy exemptions
  const trajectory: TaxExpYearPoint[] = [];
  const potentialTax = s.gdpTrillion * (s.baselineTaxRatioPct / 100);
  const sunsetStrength = s.sunsetReviewStrictnessPct / 100;

  for (let y = 1; y <= 5; y += 1) {
    // Strong sunset review prunes redundant exemptions over years 2..5 while preserving productive base
    const pruningPct =
      y === 1 ? 0 : (sunsetStrength - 0.35) * 0.08 * (y - 1);
    const grossY = Math.max(
      core.grossTaxExpTrillion * 0.65,
      core.grossTaxExpTrillion * (1 - pruningPct)
    );
    const recoveryRamp = Math.min(1.18, 0.88 + 0.075 * y);
    const recoveryY = Math.min(
      grossY * 0.92,
      core.totalInducedRecoveryTrillion *
        recoveryRamp *
        (1 + Math.max(0, sunsetStrength - 0.4) * 0.12 * (y - 1))
    );
    const netDrainY = Math.max(0, grossY - recoveryY);
    const gdpY = s.gdpTrillion * Math.pow(1.055, y - 1);
    const potentialY = potentialTax * Math.pow(1.055, y - 1);
    const effTaxRatioY = ((potentialY - netDrainY) / gdpY) * 100;

    trajectory.push({
      year: y,
      label: `Thn ${y}`,
      grossExpenditureTrillion: round1(grossY),
      inducedRecoveryTrillion: round1(recoveryY),
      netFiscalDrainTrillion: round1(netDrainY),
      effectiveTaxRatioPct: round2(effTaxRatioY),
    });
  }

  const mkBench = (
    id: TaxExpStrategyBenchmark["id"],
    label: string,
    override: Partial<TaxExpenditureParams>
  ): TaxExpStrategyBenchmark => {
    const sim = runRawTaxExpenditure({ ...s, ...override });
    return {
      id,
      label,
      grossCostTrillion: sim.grossTaxExpTrillion,
      recoveryPct: sim.revenueRecoveryPct,
      netFiscalDrainTrillion: sim.netFiscalDrainTrillion,
      gdpGainTrillion: sim.totalGdpValueAddedTrillion,
      benefitToCostRatio: sim.benefitToCostRatio,
    };
  };

  const strategyBenchmarks: TaxExpStrategyBenchmark[] = [
    mkBench("blanket_status_quo", "Pembebasan Umum (Tanpa Sunset)", {
      targetingPrecisionPct: 35,
      sunsetReviewStrictnessPct: 20,
      sectoralMultiplier: Math.min(1.25, s.sectoralMultiplier),
    }),
    mkBench("sunset_targeted", "Sunset Clause & Penajaman Sasaran", {
      vatExemptionTrillion: Math.max(90, Math.round(s.vatExemptionTrillion * 0.72)),
      targetingPrecisionPct: 78,
      sunsetReviewStrictnessPct: 84,
    }),
    mkBench(
      "performance_credit",
      "Konversi ke Kredit Pajak Kinerja (R&D/EV)",
      {
        vatExemptionTrillion: Math.max(95, Math.round(s.vatExemptionTrillion * 0.65)),
        targetedCreditsTrillion: Math.min(90, s.targetedCreditsTrillion + 32),
        targetingPrecisionPct: 82,
        sectoralMultiplier: Math.max(2.0, s.sectoralMultiplier),
        sunsetReviewStrictnessPct: 80,
      }
    ),
    mkBench("on_budget_subsidy", "Pangkas Fasilitas + Subsidi On-Budget", {
      vatExemptionTrillion: 95,
      citAllowanceAndUmkmTrillion: 55,
      customsAndKekTrillion: 30,
      targetedCreditsTrillion: 25,
      targetingPrecisionPct: 86,
      sunsetReviewStrictnessPct: 90,
    }),
  ];

  const diagnosisText = `Total belanja perpajakan bruto mencapai Rp ${core.grossTaxExpTrillion} T (${core.grossTaxExpPctGdp}% PDB atau ${core.grossShareOfPotentialTaxPct}% dari pajak potensial), dengan kebocoran deadweight Rp ${core.totalLeakageTrillion} T. Melalui pengganda sektor strategis (${s.sectoralMultiplier}x), pajak sekunder yang kembali ke kas negara sebesar Rp ${core.totalInducedRecoveryTrillion} T (${core.revenueRecoveryPct}%), menyisakan beban APBN bersih Rp ${core.netFiscalDrainTrillion} T dan tax ratio efektif ${core.effectiveTaxRatioPct}%.`;

  const sunsetAdviceText =
    core.effectivenessRating === "Tidak Efektif (Bocor / Sunset Review)"
      ? `Peringatan Sunset Review: rasio pemulihan pajak hanya ${core.revenueRecoveryPct}% dengan tingkat kebocoran tinggi. Terapkan evaluasi masa berakhir (sunset clause) pada pengecualian PPN yang bersifat regresif dan alihkan ke kredit pajak berbasis penciptaan kerja atau R&D.`
      : `Penajaman sasaran (${s.targetingPrecisionPct}%) dan evaluasi berkala (${s.sunsetReviewStrictnessPct}%) menjaga rasio manfaat-biaya di ${core.benefitToCostRatio}x, menghasilkan nilai tambah PDB Rp ${core.totalGdpValueAddedTrillion} T tanpa menggerus tax ratio secara berlebihan.`;

  return {
    params: s,
    ...core,
    trajectory,
    strategyBenchmarks,
    diagnosisText,
    sunsetAdviceText,
  };
}

export function buildTargetingPrecisionSweep(
  baseParams: TaxExpenditureParams
): TaxExpSweepPoint[] {
  const levels = [30, 42, 55, 68, 80, 90];
  return levels.map((lvl) => {
    const sim = runRawTaxExpenditure({
      ...baseParams,
      targetingPrecisionPct: lvl,
    });
    return {
      paramValue: lvl,
      grossPctGdp: sim.grossTaxExpPctGdp,
      recoveryPct: sim.revenueRecoveryPct,
      benefitToCostRatio: sim.benefitToCostRatio,
      effectiveTaxRatioPct: sim.effectiveTaxRatioPct,
    };
  });
}

export function buildVatExemptionScaleSweep(
  baseParams: TaxExpenditureParams
): TaxExpSweepPoint[] {
  const scales = [90, 130, 175, 220, 270, 315];
  return scales.map((vat) => {
    const sim = runRawTaxExpenditure({
      ...baseParams,
      vatExemptionTrillion: vat,
    });
    return {
      paramValue: vat,
      grossPctGdp: sim.grossTaxExpPctGdp,
      recoveryPct: sim.revenueRecoveryPct,
      benefitToCostRatio: sim.benefitToCostRatio,
      effectiveTaxRatioPct: sim.effectiveTaxRatioPct,
    };
  });
}

export function loadSavedTaxExpScenarios(): SavedTaxExpScenario[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_TAX_EXP_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveTaxExpScenario(
  name: string,
  activeCase: TaxExpCaseStudy,
  params: TaxExpenditureParams,
  result: TaxExpenditureResult
): SavedTaxExpScenario[] {
  const existing = loadSavedTaxExpScenarios();
  const nextItem: SavedTaxExpScenario = {
    id: `taxexp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name,
    caseId: activeCase.id,
    caseLabel: activeCase.shortLabel,
    params: { ...params },
    grossTaxExpTrillion: result.grossTaxExpTrillion,
    grossTaxExpPctGdp: result.grossTaxExpPctGdp,
    revenueRecoveryPct: result.revenueRecoveryPct,
    benefitToCostRatio: result.benefitToCostRatio,
    effectivenessRating: result.effectivenessRating,
    createdAt: new Date().toISOString(),
  };
  const updated = [nextItem, ...existing].slice(0, 6);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_TAX_EXP_KEY, JSON.stringify(updated));
    } catch {
      // ignore storage errors
    }
  }
  return updated;
}

export function deleteTaxExpScenario(id: string): SavedTaxExpScenario[] {
  const next = loadSavedTaxExpScenarios().filter((s) => s.id !== id);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_TAX_EXP_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }
  return next;
}

export function clearTaxExpScenarios(): SavedTaxExpScenario[] {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(STORAGE_TAX_EXP_KEY);
    } catch {
      // ignore storage errors
    }
  }
  return [];
}
