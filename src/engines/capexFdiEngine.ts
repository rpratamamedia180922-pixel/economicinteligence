export interface CapexFdiParams {
  statutoryCitRatePct: number; // 10 - 35 % (PPh Badan statuter, RI = 22%)
  taxHolidayYears: number; // 0 - 20 tahun pembebasan PPh Badan
  taxHolidayReductionPct: number; // 0 - 100 % diskon tarif selama masa holiday
  oecdPillarTwoMinPct: number; // 0 (Nonaktif) atau 15 (Aktif Global Minimum Tax 15%)
  capexBudgetSharePct: number; // 5 - 35 % porsi belanja modal infrastruktur thd APBN
  publicCapexEfficiencyPct: number; // 20 - 95 % indeks efisiensi investasi publik (PIMA)
  investmentHorizonYears: number; // 10 - 25 tahun horizon proyek FDI
  fdiElasticityToCost: number; // 0.5 - 3.0 elastisitas arus FDI terhadap biaya modal
  redundancyWindfallPct: number; // 10 - 70 % porsi proyek tetap masuk walau tanpa insentif
}

export type IncentiveEfficiencyRating =
  | "Efisien (Net Positif)"
  | "Moderat (Impas Jangka Panjang)"
  | "Boros (Redundansi / Pillar Two Trap)";

export interface CapexFdiYearPoint {
  year: number;
  label: string;
  fdiInflowUsdBn: number;
  effectiveCitInYearPct: number;
  taxForegoneTrillion: number;
  inducedSpilloverTaxTrillion: number;
  netAnnualFiscalTrillion: number;
  cumulativeNetFiscalTrillion: number;
}

export interface CapexFdiSweepPoint {
  paramValue: number;
  annualFdiUsdBn: number;
  effectiveTaxRatePct: number;
  cumulativeNetFiscalTrillion: number;
  taxForegoneTotalTrillion: number;
}

export interface CapexFdiStrategyBenchmark {
  id: "status_quo" | "tax_holiday" | "capex_infra" | "hybrid_pillar2";
  label: string;
  ectrPct: number;
  annualFdiUsdBn: number;
  cumulativeNetFiscalTrillion: number;
  breakevenYear: number | null;
}

export interface CapexFdiPreset {
  id: string;
  label: string;
  description: string;
  params: CapexFdiParams;
}

export interface CapexFdiCaseStudy {
  id: string;
  shortLabel: string;
  episode: string;
  categoryTag: "Indonesia (APBN)" | "Ilustrasi Teori Klasik";
  period: string;
  contextSummary: string;
  fiscalLesson: string;
  params: CapexFdiParams;
}

export interface SavedCapexFdiScenario {
  id: string;
  name: string;
  caseId: string;
  caseLabel: string;
  params: CapexFdiParams;
  ectrPostPillarTwoPct: number;
  annualFdiUsdBn: number;
  cumulativeNetFiscalTrillion: number;
  efficiencyRating: IncentiveEfficiencyRating;
  createdAt: string;
}

export interface CapexFdiResult {
  params: CapexFdiParams;
  ectrBeforePillarTwoPct: number;
  ectrPostPillarTwoPct: number;
  pillarTwoTopUpLeakagePct: number;
  userCostOfCapitalPct: number;
  logisticsProductivityGainPct: number;
  annualFdiUsdBn: number;
  baselineFdiUsdBn: number;
  fdiFromTaxHolidayUsdBn: number;
  fdiFromCapexUsdBn: number;
  windfallRedundantFdiUsdBn: number;
  totalTaxForegoneTrillion: number;
  totalInducedSpilloverTrillion: number;
  capexOutlayTrillion: number;
  cumulativeNetFiscalTrillion: number;
  fiscalCostPerMillionFdiM: number; // Rp Miliar per $1 Juta FDI tambahan
  breakevenYear: number | null;
  efficiencyRating: IncentiveEfficiencyRating;
  trajectory: CapexFdiYearPoint[];
  strategyComparison: CapexFdiStrategyBenchmark[];
  diagnosisText: string;
  pillarTwoAdviceText: string;
}

const STORAGE_CAPEX_FDI_KEY = "ei_capex_fdi_scenarios_v1";
const FX_IDR_PER_USD_THOUSAND = 16.0; // Rp 16.000/USD => $1B = Rp 16 Triliun
const BASE_NO_INCENTIVE_FDI_USD_BN = 24.0;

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

export const DEFAULT_CAPEX_FDI_PARAMS: CapexFdiParams = {
  statutoryCitRatePct: 22,
  taxHolidayYears: 10,
  taxHolidayReductionPct: 100,
  oecdPillarTwoMinPct: 0,
  capexBudgetSharePct: 16,
  publicCapexEfficiencyPct: 64,
  investmentHorizonYears: 15,
  fdiElasticityToCost: 1.6,
  redundancyWindfallPct: 32,
};

export const CAPEX_FDI_PRESETS: CapexFdiPreset[] = [
  {
    id: "pmk_130_hilirisasi",
    label: "Tax Holiday Hilirisasi (PMK 130)",
    description:
      "PPh Badan 22% dengan pembebasan penuh 10 tahun dan belanja modal infrastruktur 16% APBN.",
    params: { ...DEFAULT_CAPEX_FDI_PARAMS },
  },
  {
    id: "oecd_pillar_two_15pct",
    label: "Rezim OECD Pillar Two (Min 15%)",
    description:
      "Pajak minimum global 15% menggerus manfaat tax holiday 0% menjadi top-up tax di negara asal investor.",
    params: {
      ...DEFAULT_CAPEX_FDI_PARAMS,
      oecdPillarTwoMinPct: 15,
    },
  },
  {
    id: "capex_infra_led",
    label: "Dorong CapEx Efisien (85%) Tanpa Holiday Panjang",
    description:
      "Fokus pada efisiensi belanja modal logistik & energi dengan tax holiday ringkas 3 tahun (50% diskon).",
    params: {
      ...DEFAULT_CAPEX_FDI_PARAMS,
      taxHolidayYears: 3,
      taxHolidayReductionPct: 50,
      capexBudgetSharePct: 24,
      publicCapexEfficiencyPct: 86,
      oecdPillarTwoMinPct: 15,
    },
  },
  {
    id: "high_redundancy_trap",
    label: "Redundansi Tinggi (Windfall 60%)",
    description:
      "Sebagian besar FDI tetap masuk demi sumber daya alam, sehingga pembebasan 15 tahun menjadi beban belanja pajak murni.",
    params: {
      ...DEFAULT_CAPEX_FDI_PARAMS,
      taxHolidayYears: 15,
      taxHolidayReductionPct: 100,
      redundancyWindfallPct: 60,
      publicCapexEfficiencyPct: 42,
    },
  },
  {
    id: "competitive_cit_broad",
    label: "Tarif PPh Kompetitif 17% & Belanja Modal 20%",
    description:
      "Menurunkan tarif PPh statuter secara permanen dengan efisiensi infrastruktur 76% tanpa ketergantungan holiday diskresioner.",
    params: {
      ...DEFAULT_CAPEX_FDI_PARAMS,
      statutoryCitRatePct: 17,
      taxHolidayYears: 0,
      taxHolidayReductionPct: 0,
      capexBudgetSharePct: 20,
      publicCapexEfficiencyPct: 76,
      oecdPillarTwoMinPct: 15,
    },
  },
];

export const CAPEX_FDI_CASE_STUDIES: CapexFdiCaseStudy[] = [
  {
    id: "ri_pmk130_hilirisasi",
    shortLabel: "RI PMK 130/2020: Hilirisasi & Smelter",
    episode: "Indonesia (Kemenkeu) — Tax Holiday Industri Pionir 10–20 Tahun",
    categoryTag: "Indonesia (APBN)",
    period: "2020–2024",
    contextSummary:
      "Pemerintah memberi pembebasan PPh Badan hingga 100% selama 5–20 tahun bagi investasi smelter nikel, petrokimia, dan ekosistem baterai EV guna mengatasi biaya logistik awal yang tinggi.",
    fiscalLesson:
      "Insentif efektif menarik modal padat modal apabila dikombinasikan dengan konektivitas pelabuhan (CapEx), namun porsi proyek yang sejatinya sudah menguntungkan perlu dibatasi agar tidak memicu windfall.",
    params: { ...DEFAULT_CAPEX_FDI_PARAMS },
  },
  {
    id: "ri_pillar_two_2025",
    shortLabel: "RI Era OECD Pillar Two (GMT 15%)",
    episode: "Indonesia (APBN) — Adaptasi Global Minimum Tax 15% & Reformasi Insentif",
    categoryTag: "Indonesia (APBN)",
    period: "2025+",
    contextSummary:
      "Di bawah konsensus OECD Pillar Two, jika tarif pajak efektif multinasional di Indonesia turun di bawah 15% akibat tax holiday, selisihnya dipungut oleh negara asal atau QDMTT.",
    fiscalLesson:
      "Saat Pillar Two aktif, belanja modal infrastruktur produktif dan kredit pajak berbasis investasi riil menjadi jauh lebih unggul daripada tax holiday tarif nol.",
    params: {
      ...DEFAULT_CAPEX_FDI_PARAMS,
      oecdPillarTwoMinPct: 15,
      capexBudgetSharePct: 21,
      publicCapexEfficiencyPct: 74,
    },
  },
  {
    id: "hall_jorgenson_cost",
    shortLabel: "Hall & Jorgenson: User Cost of Capital",
    episode: "Teori Klasik Investasi — Biaya Modal Efektif & Depresiasi Fiskal",
    categoryTag: "Ilustrasi Teori Klasik",
    period: "1967 / Klasik",
    contextSummary:
      "Keputusan investasi perusahaan multinasional ditentukan oleh User Cost of Capital setelah pajak: tarif efektif tinggi menaikkan hurdle rate proyek investasi baru.",
    fiscalLesson:
      "Pemangkasan pajak efektif menurunkan biaya modal, tetapi kualitas infrastruktur publik mampu memberikan penurunan biaya operasi permanen sepanjang usia proyek.",
    params: {
      statutoryCitRatePct: 26,
      taxHolidayYears: 6,
      taxHolidayReductionPct: 75,
      oecdPillarTwoMinPct: 0,
      capexBudgetSharePct: 18,
      publicCapexEfficiencyPct: 68,
      investmentHorizonYears: 15,
      fdiElasticityToCost: 1.9,
      redundancyWindfallPct: 25,
    },
  },
  {
    id: "capex_vs_race_to_bottom",
    shortLabel: "Race to the Bottom vs Infrastruktur Publik",
    episode: "Teori Klasik Kompetisi Pajak — Lomba Tarif 0% vs Produktivitas CapEx",
    categoryTag: "Ilustrasi Teori Klasik",
    period: "Lintas Negara",
    contextSummary:
      "Negara berkembang kerap terjebak lomba menurunkan tarif pajak hingga 0% tanpa membenahi efisiensi belanja modal jalan, pelabuhan, dan kelistrikan industri.",
    fiscalLesson:
      "Tanpa efisiensi CapEx yang baik, tax holiday panjang menghasilkan biaya fiskal tinggi per $1 juta FDI dengan pengembalian pajak jangka panjang yang negatif.",
    params: {
      statutoryCitRatePct: 24,
      taxHolidayYears: 18,
      taxHolidayReductionPct: 100,
      oecdPillarTwoMinPct: 0,
      capexBudgetSharePct: 8,
      publicCapexEfficiencyPct: 35,
      investmentHorizonYears: 15,
      fdiElasticityToCost: 1.3,
      redundancyWindfallPct: 55,
    },
  },
];

function sanitizeParams(input: CapexFdiParams): CapexFdiParams {
  return {
    statutoryCitRatePct: clamp(input.statutoryCitRatePct, 10, 35),
    taxHolidayYears: Math.round(clamp(input.taxHolidayYears, 0, 20)),
    taxHolidayReductionPct: clamp(input.taxHolidayReductionPct, 0, 100),
    oecdPillarTwoMinPct: input.oecdPillarTwoMinPct >= 15 ? 15 : 0,
    capexBudgetSharePct: clamp(input.capexBudgetSharePct, 5, 35),
    publicCapexEfficiencyPct: clamp(input.publicCapexEfficiencyPct, 20, 95),
    investmentHorizonYears: Math.round(clamp(input.investmentHorizonYears, 10, 25)),
    fdiElasticityToCost: clamp(input.fdiElasticityToCost, 0.5, 3.0),
    redundancyWindfallPct: clamp(input.redundancyWindfallPct, 10, 70),
  };
}

export function runCapexFdiSimulation(
  input: CapexFdiParams
): CapexFdiResult {
  const p = sanitizeParams(input);
  const horizon = p.investmentHorizonYears;
  const rDiscount = 0.08;

  // 1. Compute discounted Effective Corporate Tax Rate (ECTR) over project life
  let weightedCitSum = 0;
  let weightTotal = 0;
  for (let y = 1; y <= horizon; y += 1) {
    const df = Math.pow(1 + rDiscount, -y);
    const inHoliday = y <= p.taxHolidayYears;
    const rateInYear = inHoliday
      ? p.statutoryCitRatePct * (1 - p.taxHolidayReductionPct / 100)
      : p.statutoryCitRatePct;
    weightedCitSum += rateInYear * df;
    weightTotal += df;
  }

  const ectrBeforePillarTwo = weightedCitSum / Math.max(0.01, weightTotal);
  const pillarTwoFloor = p.oecdPillarTwoMinPct > 0 ? p.oecdPillarTwoMinPct : 0;
  const ectrPostPillarTwo =
    pillarTwoFloor > 0
      ? Math.max(ectrBeforePillarTwo, Math.min(p.statutoryCitRatePct, pillarTwoFloor))
      : ectrBeforePillarTwo;
  const pillarTwoTopUpLeakage = Math.max(
    0,
    ectrPostPillarTwo - ectrBeforePillarTwo
  );

  // 2. Public CapEx infrastructure productivity gain (reduces private logistics/energy drag)
  const capexEffort = (p.capexBudgetSharePct / 20) * (p.publicCapexEfficiencyPct / 100);
  const logisticsProductivityGainPct = round2(18 * Math.pow(capexEffort, 0.85));

  // 3. Hall-Jorgenson User Cost of Capital (%)
  const baseHurdleAndDep = 14.0; // 8% cost of capital + 6% economic depreciation
  const capexCostReduction = 0.22 * logisticsProductivityGainPct; // efficient infra cuts UCC
  const ucc =
    ((baseHurdleAndDep - capexCostReduction) /
      Math.max(0.45, 1 - (ectrPostPillarTwo / 100) * 0.65));

  // Reference baseline: statutory CIT, 0 holiday, moderate CapEx (12%, 50% eff)
  const refCapexGain = 18 * Math.pow((12 / 20) * 0.5, 0.85);
  const refUcc =
    (baseHurdleAndDep - 0.22 * refCapexGain) /
    Math.max(0.45, 1 - (p.statutoryCitRatePct / 100) * 0.65);

  // Decompose FDI impact relative to no-holiday / same CapEx counterfactual
  const uccNoHoliday =
    (baseHurdleAndDep - capexCostReduction) /
    Math.max(0.45, 1 - (p.statutoryCitRatePct / 100) * 0.65);

  const totalFdiFactor = Math.pow(refUcc / Math.max(4, ucc), p.fdiElasticityToCost);
  const capexOnlyFactor = Math.pow(
    refUcc / Math.max(4, uccNoHoliday),
    p.fdiElasticityToCost
  );

  const annualFdiUsdBn = clamp(
    BASE_NO_INCENTIVE_FDI_USD_BN * totalFdiFactor,
    8,
    90
  );
  const fdiWithCapexOnlyUsdBn = clamp(
    BASE_NO_INCENTIVE_FDI_USD_BN * capexOnlyFactor,
    8,
    90
  );

  const rawHolidayGain = Math.max(0, annualFdiUsdBn - fdiWithCapexOnlyUsdBn);
  const redundancyRatio = p.redundancyWindfallPct / 100;
  // Windfall applies to holiday-induced portion + baseline projects claiming holiday
  const netAdditionalHolidayFdi = rawHolidayGain * (1 - redundancyRatio * 0.55);
  const windfallRedundantFdi = Math.max(0, rawHolidayGain - netAdditionalHolidayFdi);

  const fdiFromCapexUsdBn = Math.max(
    0,
    fdiWithCapexOnlyUsdBn - BASE_NO_INCENTIVE_FDI_USD_BN
  );

  // 4. Multi-year fiscal flow simulation (Year 1..Year N)
  const trajectory: CapexFdiYearPoint[] = [];
  let totalTaxForegone = 0;
  let totalInducedSpillover = 0;
  let cumulativeNet = 0;
  let breakevenYear: number | null = null;

  // Incremental annual APBN CapEx outlay dedicated to industrial infrastructure above 10% baseline (Trillion Rp)
  const annualCapexAllocationT =
    Math.max(0, p.capexBudgetSharePct - 8) * 14.5 * (1 - (p.publicCapexEfficiencyPct - 50) * 0.002);
  const totalCapexOutlayT = annualCapexAllocationT * horizon;

  // Project stock matures over years 1..5
  for (let y = 1; y <= horizon; y += 1) {
    const ramp = Math.min(1, 0.45 + 0.14 * y);
    const fdiYear = annualFdiUsdBn * ramp;
    const fdiIdrTrillion = fdiYear * FX_IDR_PER_USD_THOUSAND;

    // Pre-tax corporate profit margin on cumulative active FDI stock (~11% ROA)
    const taxableProfitBaseT = fdiIdrTrillion * 0.24;

    const inHoliday = y <= p.taxHolidayYears;
    const rateInYear = inHoliday
      ? p.statutoryCitRatePct * (1 - p.taxHolidayReductionPct / 100)
      : p.statutoryCitRatePct;

    // Tax expenditure (revenue foregone): discounted CIT lost on projects that receive holiday, weighted by windfall share
    const statutoryCitDueT = taxableProfitBaseT * (p.statutoryCitRatePct / 100);
    const actualCitCollectedT = taxableProfitBaseT * (rateInYear / 100);
    const rawForegoneT = Math.max(0, statutoryCitDueT - actualCitCollectedT);
    // True fiscal cost scales up with redundancy windfall (giving away tax on FDI that would arrive anyway)
    const effectiveForegoneT = rawForegoneT * (0.45 + 0.85 * redundancyRatio);

    // Induced tax spillovers (PPh21 payroll + PPN domestic supply chain + post-holiday CIT + CapEx productivity spillover)
    const netProductiveFdiT =
      (BASE_NO_INCENTIVE_FDI_USD_BN * 0.25 +
        fdiFromCapexUsdBn +
        netAdditionalHolidayFdi) *
      ramp *
      FX_IDR_PER_USD_THOUSAND;

    const spilloverTaxesT =
      netProductiveFdiT * 0.068 * (0.7 + 0.55 * (p.publicCapexEfficiencyPct / 100)) +
      (inHoliday ? actualCitCollectedT * 0.55 : statutoryCitDueT * 0.85);

    const netAnnualT =
      spilloverTaxesT - effectiveForegoneT - annualCapexAllocationT * 0.45;
    cumulativeNet += netAnnualT;

    if (breakevenYear === null && y >= 3 && cumulativeNet > 0) {
      breakevenYear = y;
    }

    totalTaxForegone += effectiveForegoneT;
    totalInducedSpillover += spilloverTaxesT;

    trajectory.push({
      year: y,
      label: `Thn ${y}`,
      fdiInflowUsdBn: round2(fdiYear),
      effectiveCitInYearPct: round1(rateInYear),
      taxForegoneTrillion: round2(effectiveForegoneT),
      inducedSpilloverTaxTrillion: round2(spilloverTaxesT),
      netAnnualFiscalTrillion: round2(netAnnualT),
      cumulativeNetFiscalTrillion: round2(cumulativeNet),
    });
  }

  let efficiencyRating: IncentiveEfficiencyRating = "Efisien (Net Positif)";
  if (
    cumulativeNet < 0 ||
    (p.oecdPillarTwoMinPct >= 15 && pillarTwoTopUpLeakage >= 4 && p.taxHolidayYears >= 6) ||
    p.redundancyWindfallPct >= 55
  ) {
    efficiencyRating = "Boros (Redundansi / Pillar Two Trap)";
  } else if (cumulativeNet < 120 || (breakevenYear !== null && breakevenYear >= 9)) {
    efficiencyRating = "Moderat (Impas Jangka Panjang)";
  }

  const extraFdiUsdBn = Math.max(
    0.1,
    fdiFromCapexUsdBn + netAdditionalHolidayFdi
  );
  const fiscalCostPerMillionFdiM = round1(
    ((totalTaxForegone + totalCapexOutlayT * 0.3) / (extraFdiUsdBn * 1000)) * 1000
  );

  // Strategy comparison matrix (keeping economic & structural context constant)
  const buildBench = (
    id: CapexFdiStrategyBenchmark["id"],
    label: string,
    override: Partial<CapexFdiParams>
  ): CapexFdiStrategyBenchmark => {
    const sim = runCapexFdiSimulationRaw({ ...p, ...override });
    return {
      id,
      label,
      ectrPct: sim.ectrPostPillarTwoPct,
      annualFdiUsdBn: sim.annualFdiUsdBn,
      cumulativeNetFiscalTrillion: sim.cumulativeNetFiscalTrillion,
      breakevenYear: sim.breakevenYear,
    };
  };

  const strategyComparison: CapexFdiStrategyBenchmark[] = [
    buildBench("status_quo", "Tanpa Tax Holiday (CapEx Standar)", {
      taxHolidayYears: 0,
      taxHolidayReductionPct: 0,
      capexBudgetSharePct: 12,
      publicCapexEfficiencyPct: 55,
    }),
    buildBench("tax_holiday", "Tax Holiday Agresif (15 Thn / 100%)", {
      taxHolidayYears: 15,
      taxHolidayReductionPct: 100,
    }),
    buildBench("capex_infra", "CapEx Efisien (85%) + Holiday 3 Thn", {
      taxHolidayYears: 3,
      taxHolidayReductionPct: 50,
      capexBudgetSharePct: 24,
      publicCapexEfficiencyPct: 85,
    }),
    buildBench("hybrid_pillar2", "Kombinasi Tarif 17% & CapEx Efisien", {
      statutoryCitRatePct: 17,
      taxHolidayYears: 2,
      taxHolidayReductionPct: 40,
      capexBudgetSharePct: 20,
      publicCapexEfficiencyPct: 78,
    }),
  ];

  const diagnosisText = `Insentif ${p.taxHolidayYears} tahun (diskon ${p.taxHolidayReductionPct}%) menurunkan tarif pajak efektif menjadi ${round1(ectrPostPillarTwo)}% dan menarik FDI sebesar $${round1(annualFdiUsdBn)} Miliar/thn (+$${round1(rawHolidayGain)} Miliar dari holiday, +$${round1(fdiFromCapexUsdBn)} Miliar dari efisiensi CapEx). Selama ${horizon} tahun, belanja pajak mencapai Rp ${round1(totalTaxForegone)} T dengan saldo fiskal bersih kumulatif Rp ${round1(cumulativeNet)} T.`;

  const pillarTwoAdviceText =
    p.oecdPillarTwoMinPct >= 15 && pillarTwoTopUpLeakage > 0.5
      ? `Peringatan OECD Pillar Two: tarif efektif awal (${round1(ectrBeforePillarTwo)}%) jatuh di bawah batas minimum global 15%, memicu kebocoran top-up tax sebesar ${round1(pillarTwoTopUpLeakage)}% ke yurisdiksi asal investor. Alihkan belanja pajak menuju belanja modal infrastruktur produktif (efisiensi ${p.publicCapexEfficiencyPct}%) atau kredit investasi berkualitas.`
      : `Efisiensi belanja modal (${p.publicCapexEfficiencyPct}%) menyumbang penurunan biaya logistik & produksi sebesar ${logisticsProductivityGainPct}%. Menjaga redundansi windfall di bawah 30% dan memperbesar porsi belanja infrastruktur memastikan pengembalian fiskal bersih tetap positif.`;

  return {
    params: p,
    ectrBeforePillarTwoPct: round2(ectrBeforePillarTwo),
    ectrPostPillarTwoPct: round2(ectrPostPillarTwo),
    pillarTwoTopUpLeakagePct: round2(pillarTwoTopUpLeakage),
    userCostOfCapitalPct: round2(ucc),
    logisticsProductivityGainPct,
    annualFdiUsdBn: round2(annualFdiUsdBn),
    baselineFdiUsdBn: BASE_NO_INCENTIVE_FDI_USD_BN,
    fdiFromTaxHolidayUsdBn: round2(rawHolidayGain),
    fdiFromCapexUsdBn: round2(fdiFromCapexUsdBn),
    windfallRedundantFdiUsdBn: round2(windfallRedundantFdi),
    totalTaxForegoneTrillion: round1(totalTaxForegone),
    totalInducedSpilloverTrillion: round1(totalInducedSpillover),
    capexOutlayTrillion: round1(totalCapexOutlayT),
    cumulativeNetFiscalTrillion: round1(cumulativeNet),
    fiscalCostPerMillionFdiM,
    breakevenYear,
    efficiencyRating,
    trajectory,
    strategyComparison,
    diagnosisText,
    pillarTwoAdviceText,
  };
}

// Helper avoiding infinite recursion when building the 4-strategy comparison table
function runCapexFdiSimulationRaw(p: CapexFdiParams): {
  ectrPostPillarTwoPct: number;
  annualFdiUsdBn: number;
  cumulativeNetFiscalTrillion: number;
  breakevenYear: number | null;
} {
  const s = sanitizeParams(p);
  const horizon = s.investmentHorizonYears;
  const rDiscount = 0.08;
  let weightedCitSum = 0;
  let weightTotal = 0;
  for (let y = 1; y <= horizon; y += 1) {
    const df = Math.pow(1 + rDiscount, -y);
    const rateInYear =
      y <= s.taxHolidayYears
        ? s.statutoryCitRatePct * (1 - s.taxHolidayReductionPct / 100)
        : s.statutoryCitRatePct;
    weightedCitSum += rateInYear * df;
    weightTotal += df;
  }
  const ectrBefore = weightedCitSum / Math.max(0.01, weightTotal);
  const ectrPost =
    s.oecdPillarTwoMinPct > 0
      ? Math.max(ectrBefore, Math.min(s.statutoryCitRatePct, s.oecdPillarTwoMinPct))
      : ectrBefore;
  const capexEffort =
    (s.capexBudgetSharePct / 20) * (s.publicCapexEfficiencyPct / 100);
  const gain = 18 * Math.pow(capexEffort, 0.85);
  const ucc =
    (14.0 - 0.22 * gain) / Math.max(0.45, 1 - (ectrPost / 100) * 0.65);
  const refGain = 18 * Math.pow((12 / 20) * 0.5, 0.85);
  const refUcc =
    (14.0 - 0.22 * refGain) /
    Math.max(0.45, 1 - (s.statutoryCitRatePct / 100) * 0.65);
  const uccNoHol =
    (14.0 - 0.22 * gain) /
    Math.max(0.45, 1 - (s.statutoryCitRatePct / 100) * 0.65);

  const fdi = clamp(
    BASE_NO_INCENTIVE_FDI_USD_BN *
      Math.pow(refUcc / Math.max(4, ucc), s.fdiElasticityToCost),
    8,
    90
  );
  const fdiCapexOnly = clamp(
    BASE_NO_INCENTIVE_FDI_USD_BN *
      Math.pow(refUcc / Math.max(4, uccNoHol), s.fdiElasticityToCost),
    8,
    90
  );
  const rawHolGain = Math.max(0, fdi - fdiCapexOnly);
  const redundancyRatio = s.redundancyWindfallPct / 100;
  const netHolFdi = rawHolGain * (1 - redundancyRatio * 0.55);
  const fdiFromCapex = Math.max(0, fdiCapexOnly - BASE_NO_INCENTIVE_FDI_USD_BN);
  const annualCapexT =
    Math.max(0, s.capexBudgetSharePct - 8) *
    14.5 *
    (1 - (s.publicCapexEfficiencyPct - 50) * 0.002);

  let cumNet = 0;
  let breakeven: number | null = null;
  for (let y = 1; y <= horizon; y += 1) {
    const ramp = Math.min(1, 0.45 + 0.14 * y);
    const taxableT = fdi * ramp * FX_IDR_PER_USD_THOUSAND * 0.24;
    const rateInY =
      y <= s.taxHolidayYears
        ? s.statutoryCitRatePct * (1 - s.taxHolidayReductionPct / 100)
        : s.statutoryCitRatePct;
    const statT = taxableT * (s.statutoryCitRatePct / 100);
    const actT = taxableT * (rateInY / 100);
    const foregoneT =
      Math.max(0, statT - actT) * (0.45 + 0.85 * redundancyRatio);
    const netProdT =
      (BASE_NO_INCENTIVE_FDI_USD_BN * 0.25 + fdiFromCapex + netHolFdi) *
      ramp *
      FX_IDR_PER_USD_THOUSAND;
    const spilloverT =
      netProdT * 0.068 * (0.7 + 0.55 * (s.publicCapexEfficiencyPct / 100)) +
      (y <= s.taxHolidayYears ? actT * 0.55 : statT * 0.85);
    cumNet += spilloverT - foregoneT - annualCapexT * 0.45;
    if (breakeven === null && y >= 3 && cumNet > 0) breakeven = y;
  }

  return {
    ectrPostPillarTwoPct: round2(ectrPost),
    annualFdiUsdBn: round2(fdi),
    cumulativeNetFiscalTrillion: round1(cumNet),
    breakevenYear: breakeven,
  };
}

export function buildHolidayDurationSweep(
  baseParams: CapexFdiParams
): CapexFdiSweepPoint[] {
  const durations = [0, 3, 5, 10, 15, 20];
  return durations.map((yr) => {
    const sim = runCapexFdiSimulation({ ...baseParams, taxHolidayYears: yr });
    return {
      paramValue: yr,
      annualFdiUsdBn: sim.annualFdiUsdBn,
      effectiveTaxRatePct: sim.ectrPostPillarTwoPct,
      cumulativeNetFiscalTrillion: sim.cumulativeNetFiscalTrillion,
      taxForegoneTotalTrillion: sim.totalTaxForegoneTrillion,
    };
  });
}

export function buildCapexEfficiencySweep(
  baseParams: CapexFdiParams
): CapexFdiSweepPoint[] {
  const effLevels = [25, 40, 55, 70, 85, 95];
  return effLevels.map((eff) => {
    const sim = runCapexFdiSimulation({
      ...baseParams,
      publicCapexEfficiencyPct: eff,
    });
    return {
      paramValue: eff,
      annualFdiUsdBn: sim.annualFdiUsdBn,
      effectiveTaxRatePct: sim.ectrPostPillarTwoPct,
      cumulativeNetFiscalTrillion: sim.cumulativeNetFiscalTrillion,
      taxForegoneTotalTrillion: sim.totalTaxForegoneTrillion,
    };
  });
}

export function loadSavedCapexFdiScenarios(): SavedCapexFdiScenario[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_CAPEX_FDI_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCapexFdiScenario(
  name: string,
  activeCase: CapexFdiCaseStudy,
  params: CapexFdiParams,
  result: CapexFdiResult
): SavedCapexFdiScenario[] {
  const existing = loadSavedCapexFdiScenarios();
  const nextItem: SavedCapexFdiScenario = {
    id: `capex_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name,
    caseId: activeCase.id,
    caseLabel: activeCase.shortLabel,
    params: { ...params },
    ectrPostPillarTwoPct: result.ectrPostPillarTwoPct,
    annualFdiUsdBn: result.annualFdiUsdBn,
    cumulativeNetFiscalTrillion: result.cumulativeNetFiscalTrillion,
    efficiencyRating: result.efficiencyRating,
    createdAt: new Date().toISOString(),
  };
  const updated = [nextItem, ...existing].slice(0, 6);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(
        STORAGE_CAPEX_FDI_KEY,
        JSON.stringify(updated)
      );
    } catch {
      // ignore storage errors
    }
  }
  return updated;
}

export function deleteCapexFdiScenario(
  id: string
): SavedCapexFdiScenario[] {
  const next = loadSavedCapexFdiScenarios().filter((s) => s.id !== id);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(
        STORAGE_CAPEX_FDI_KEY,
        JSON.stringify(next)
      );
    } catch {
      // ignore storage errors
    }
  }
  return next;
}

export function clearCapexFdiScenarios(): SavedCapexFdiScenario[] {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(STORAGE_CAPEX_FDI_KEY);
    } catch {
      // ignore storage errors
    }
  }
  return [];
}
