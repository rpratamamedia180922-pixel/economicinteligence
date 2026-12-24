export interface FiscalStabilizationParams {
  initialSalPctGdp: number; // 0.0 - 8.0 % PDB saldo awal SAL / Dana Stabilisasi
  cycleShockAmplitudePct: number; // 1.0 - 6.0 % PDB amplitudo siklus boom-bust & komoditas
  windfallSavingRulePct: number; // 0 - 100 % porsi windfall siklikal yang wajib ditabung ke SAL
  counterCyclicalResponse: number; // -0.60 - +1.20 respon kebijakan belanja terhadap output gap
  statutoryDeficitLimitPct: number; // 2.0 - 6.0 % PDB batas defisit hukum (RI UU 17/2003 = 3.0%)
  revenueCycleElasticity: number; // 0.6 - 1.8 elastisitas penerimaan terhadap siklus ekonomi
  fiscalMultiplier: number; // 0.4 - 1.8 pengganda fiskal terhadap stabilisasi output gap
  minSalReserveFloorPct: number; // 0.0 - 2.5 % PDB batas cadangan kas minimal SAL
}

export type CyclicalStanceRating =
  | "Kontra-Siklis Sehat"
  | "Netral / Terbatas"
  | "Prosiklikal Rentan";

export interface FiscalStabilizationYearPoint {
  year: number;
  label: string;
  phaseLabel: string;
  rawOutputGapPct: number;
  stabilizedOutputGapPct: number;
  structuralBalancePct: number;
  overallBalancePct: number;
  marketFinancedDeficitPct: number;
  fiscalImpulsePct: number;
  salFlowPctGdp: number;
  salStockPctGdp: number;
  breachesDeficitLimit: boolean;
}

export interface FiscalStabilizationSweepPoint {
  paramValue: number;
  terminalSalPctGdp: number;
  counterCyclicalScore: number;
  volatilityReductionPct: number;
  peakMarketDeficitPct: number;
}

export interface FiscalStabilizationBenchmark {
  id: "rigid_3pct" | "procyclical_boom" | "balanced_sal" | "chile_norway_strict";
  label: string;
  terminalSalPctGdp: number;
  counterCyclicalScore: number;
  volatilityReductionPct: number;
  peakMarketDeficitPct: number;
  rating: CyclicalStanceRating;
}

export interface FiscalStabilizationPreset {
  id: string;
  label: string;
  description: string;
  params: FiscalStabilizationParams;
}

export interface FiscalStabilizationCaseStudy {
  id: string;
  shortLabel: string;
  episode: string;
  categoryTag: "Indonesia (APBN)" | "Ilustrasi Teori Klasik";
  period: string;
  contextSummary: string;
  fiscalLesson: string;
  params: FiscalStabilizationParams;
}

export interface SavedFiscalStabilizationScenario {
  id: string;
  name: string;
  caseId: string;
  caseLabel: string;
  params: FiscalStabilizationParams;
  terminalSalPctGdp: number;
  counterCyclicalScore: number;
  volatilityReductionPct: number;
  stanceRating: CyclicalStanceRating;
  createdAt: string;
}

export interface FiscalStabilizationResult {
  params: FiscalStabilizationParams;
  terminalSalPctGdp: number;
  salPeakPctGdp: number;
  totalSalDrawdownPctGdp: number;
  counterCyclicalScore: number; // -100 to +100
  stanceRating: CyclicalStanceRating;
  rawOutputVolatilityPct: number;
  stabilizedOutputVolatilityPct: number;
  volatilityReductionPct: number;
  peakMarketDeficitPct: number; // Negative or positive deficit magnitude (e.g. 3.4% deficit)
  deficitLimitMarginPct: number; // statutoryDeficitLimitPct - peakMarketDeficitPct
  breachYearsCount: number;
  cumulativeDebtAddedPctGdp: number;
  trajectory: FiscalStabilizationYearPoint[];
  policyBenchmarks: FiscalStabilizationBenchmark[];
  diagnosisText: string;
  ruleAdviceText: string;
}

const STORAGE_FISCAL_SAL_KEY = "ei_fiscal_stabilization_sal_v1";

// 10-year macro-commodity boom -> normalize -> bust -> recovery profile
const CYCLE_PROFILE: Array<{ factor: number; phase: string }> = [
  { factor: 0.72, phase: "Boom Awal" },
  { factor: 1.0, phase: "Puncak Boom" },
  { factor: 0.52, phase: "Boom Lanjut" },
  { factor: 0.08, phase: "Normalisasi" },
  { factor: -0.24, phase: "Perlambatan" },
  { factor: -0.82, phase: "Kontraksi" },
  { factor: -1.04, phase: "Palung Krisis" },
  { factor: -0.62, phase: "Resesi Lanjut" },
  { factor: -0.15, phase: "Pemulihan" },
  { factor: 0.28, phase: "Ekspansi" },
];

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

function stdDev(arr: number[]): number {
  if (arr.length === 0) return 0;
  const mean = arr.reduce((a, b) => a + b, 0) / arr.length;
  const variance =
    arr.reduce((sum, x) => sum + (x - mean) * (x - mean), 0) / arr.length;
  return Math.sqrt(variance);
}

export const DEFAULT_FISCAL_STABILIZATION_PARAMS: FiscalStabilizationParams = {
  initialSalPctGdp: 2.2,
  cycleShockAmplitudePct: 3.2,
  windfallSavingRulePct: 65,
  counterCyclicalResponse: 0.75,
  statutoryDeficitLimitPct: 3.0,
  revenueCycleElasticity: 1.15,
  fiscalMultiplier: 1.1,
  minSalReserveFloorPct: 0.8,
};

export const FISCAL_STABILIZATION_PRESETS: FiscalStabilizationPreset[] = [
  {
    id: "ri_sal_balanced_countercyclical",
    label: "Kaidah Kontra-Siklis & Tabung SAL (65%)",
    description:
      "Menyisihkan 65% windfall boom ke SAL untuk menyokong stimulus otomatis saat resesi tanpa melanggar batas 3%.",
    params: { ...DEFAULT_FISCAL_STABILIZATION_PARAMS },
  },
  {
    id: "procyclical_spend_all",
    label: "Perangkap Prosiklikal (Habiskan Windfall)",
    description:
      "Tidak menabung saat boom (0%) dan memotong belanja saat resesi demi mengejar batas defisit kaku.",
    params: {
      ...DEFAULT_FISCAL_STABILIZATION_PARAMS,
      initialSalPctGdp: 0.5,
      windfallSavingRulePct: 0,
      counterCyclicalResponse: -0.45,
      minSalReserveFloorPct: 0.2,
    },
  },
  {
    id: "perppu_crisis_sal_release",
    label: "Relaksasi Krisis 5% PDB & Pencairan SAL",
    description:
      "Membuka ruang defisit sementara saat guncangan berat (−4,5% PDB) disertai pencairan penuh SAL di atas cadangan.",
    params: {
      ...DEFAULT_FISCAL_STABILIZATION_PARAMS,
      initialSalPctGdp: 2.8,
      cycleShockAmplitudePct: 4.6,
      windfallSavingRulePct: 75,
      counterCyclicalResponse: 1.0,
      statutoryDeficitLimitPct: 5.0,
      minSalReserveFloorPct: 0.5,
    },
  },
  {
    id: "chile_structural_rule",
    label: "Aturan Keseimbangan Struktural Ketat (90%)",
    description:
      "Mengunci belanja pada pendapatan struktural dan menyetor 90% surplus siklikal ke dana stabilisasi.",
    params: {
      ...DEFAULT_FISCAL_STABILIZATION_PARAMS,
      initialSalPctGdp: 3.0,
      windfallSavingRulePct: 90,
      counterCyclicalResponse: 0.95,
      minSalReserveFloorPct: 1.2,
    },
  },
  {
    id: "rigid_balanced_budget_no_sal",
    label: "Aturan Defisit Ketat 2,5% Tanpa Penyangga SAL",
    description:
      "Batas defisit rendah tanpa mekanisme tabungan boom memaksa pengetatan fiskal di tengah penurunan ekonomi.",
    params: {
      ...DEFAULT_FISCAL_STABILIZATION_PARAMS,
      initialSalPctGdp: 0.2,
      windfallSavingRulePct: 10,
      counterCyclicalResponse: -0.25,
      statutoryDeficitLimitPct: 2.5,
      minSalReserveFloorPct: 0.2,
    },
  },
];

export const FISCAL_STABILIZATION_CASE_STUDIES: FiscalStabilizationCaseStudy[] =
  [
    {
      id: "ri_sal_windfall_2021_2024",
      shortLabel: "RI SAL & Windfall Komoditas 2021–2024",
      episode:
        "Indonesia (APBN) — Akumulasi Saldo Anggaran Lebih Saat Boom Batu Bara & CPO",
      categoryTag: "Indonesia (APBN)",
      period: "2021–2024",
      contextSummary:
        "Lonjakan harga komoditas energi dan CPO pasca-pandemi mendorong penerimaan PNBP dan PPh Badan melampaui target APBN, menghasilkan akumulasi Saldo Anggaran Lebih (SAL) di atas Rp 450 T sebagai bantalan risiko pasar SBN.",
      fiscalLesson:
        "Menabung sebagian windfall komoditas ke dalam SAL menahan ekspansi belanja permanen yang tidak berkelanjutan sekaligus menyediakan kas siap pakai ketika siklus berbalik turun.",
      params: { ...DEFAULT_FISCAL_STABILIZATION_PARAMS },
    },
    {
      id: "ri_perppu_2020_relaxation",
      shortLabel: "RI Perppu 1/2020: Relaksasi Batas Defisit 3% & SAL",
      episode:
        "Indonesia (APBN) — Klausul Escape Kontra-Siklis & Pemulihan Ekonomi",
      categoryTag: "Indonesia (APBN)",
      period: "2020–2022",
      contextSummary:
        "Saat guncangan resesi menggerus penerimaan pajak secara tajam, klausul escape Perppu 1/2020 melonggarkan batas defisit 3% sementara serta memanfaatkan pencairan SAL untuk program PEN sebelum kembali ke bawah 3% pada 2022.",
      fiscalLesson:
        "Aturan fiskal modern memerlukan klausul pengaman darurat dan cadangan likuiditas SAL agar APBN dapat berperan sebagai peredam guncangan tanpa kehilangan kredibilitas jangka menengah.",
      params: {
        ...DEFAULT_FISCAL_STABILIZATION_PARAMS,
        initialSalPctGdp: 2.4,
        cycleShockAmplitudePct: 4.5,
        windfallSavingRulePct: 70,
        counterCyclicalResponse: 1.05,
        statutoryDeficitLimitPct: 5.5,
        fiscalMultiplier: 1.25,
        minSalReserveFloorPct: 0.5,
      },
    },
    {
      id: "chile_structural_balance_rule",
      shortLabel: "Chili & Norwegia: Keseimbangan Struktural & Stabilization Fund",
      episode:
        "Teori Klasik Aturan Fiskal — Cyclically Adjusted Balance & Dana Komoditas",
      categoryTag: "Ilustrasi Teori Klasik",
      period: "2001–Klasik",
      contextSummary:
        "Model keseimbangan struktural Chili mematok belanja pemerintah pada tren pendapatan jangka panjang (harga tembaga referensi), sehingga surplus saat boom otomatis disetor ke dana stabilisasi dan dicairkan saat resesi.",
      fiscalLesson:
        "Menargetkan keseimbangan struktural (CAB) dengan penyisihan windfall di atas 80% memangkas volatilitas output gap jauh lebih efektif daripada aturan batas defisit nominal semata.",
      params: {
        initialSalPctGdp: 3.2,
        cycleShockAmplitudePct: 3.6,
        windfallSavingRulePct: 90,
        counterCyclicalResponse: 1.0,
        statutoryDeficitLimitPct: 3.0,
        revenueCycleElasticity: 1.35,
        fiscalMultiplier: 1.15,
        minSalReserveFloorPct: 1.0,
      },
    },
    {
      id: "gavin_perotti_procyclical_trap",
      shortLabel: "Gavin & Perotti: Perangkap Prosiklikal Negara Berkembang",
      episode:
        "Teori Klasik Keuangan Publik — When It Rains, It Pours (Kaminsky et al.)",
      categoryTag: "Ilustrasi Teori Klasik",
      period: "1997 / Klasik",
      contextSummary:
        "Banyak negara komoditas menaikkan belanja rutin saat boom harga ekspor, namun kehilangan akses pembiayaan dan terpaksa memangkas investasi publik tepat di tengah resesi demi menahan defisit.",
      fiscalLesson:
        "Tanpa aturan tabungan SAL dan respon kontra-siklis, kebijakan fiskal justru memperbesar ayunan boom-bust (volatilitas PDB meningkat) dan memperburuk beban sosial saat krisis.",
      params: {
        initialSalPctGdp: 0.4,
        cycleShockAmplitudePct: 3.8,
        windfallSavingRulePct: 0,
        counterCyclicalResponse: -0.5,
        statutoryDeficitLimitPct: 3.0,
        revenueCycleElasticity: 1.25,
        fiscalMultiplier: 1.2,
        minSalReserveFloorPct: 0.2,
      },
    },
  ];

function sanitizeParams(
  input: FiscalStabilizationParams
): FiscalStabilizationParams {
  return {
    initialSalPctGdp: clamp(input.initialSalPctGdp, 0.0, 8.0),
    cycleShockAmplitudePct: clamp(input.cycleShockAmplitudePct, 1.0, 6.0),
    windfallSavingRulePct: clamp(input.windfallSavingRulePct, 0, 100),
    counterCyclicalResponse: clamp(input.counterCyclicalResponse, -0.6, 1.2),
    statutoryDeficitLimitPct: clamp(input.statutoryDeficitLimitPct, 2.0, 6.0),
    revenueCycleElasticity: clamp(input.revenueCycleElasticity, 0.6, 1.8),
    fiscalMultiplier: clamp(input.fiscalMultiplier, 0.4, 1.8),
    minSalReserveFloorPct: clamp(input.minSalReserveFloorPct, 0.0, 2.5),
  };
}

function runRawStabilization(
  input: FiscalStabilizationParams
): Omit<FiscalStabilizationResult, "policyBenchmarks"> {
  const s = sanitizeParams(input);
  const baseStructuralBalance = -1.95; // Defisit struktural APBN jangka menengah (% PDB)

  let salStock = s.initialSalPctGdp;
  let salPeak = salStock;
  let totalSalDrawdown = 0;
  let cumulativeDebtAdded = 0;
  let peakMarketDeficit = 0;
  let breachYearsCount = 0;

  const trajectory: FiscalStabilizationYearPoint[] = [];
  const rawGaps: number[] = [];
  const stabilizedGaps: number[] = [];
  const impulses: number[] = [];

  for (let i = 0; i < CYCLE_PROFILE.length; i += 1) {
    const year = 2025 + i;
    const { factor, phase } = CYCLE_PROFILE[i];
    const rawOutputGap = s.cycleShockAmplitudePct * factor;

    // Cyclical revenue sensitivity (~0.16 * elasticity per 1% output gap)
    const cyclicalRevenue =
      rawOutputGap * 0.16 * s.revenueCycleElasticity;

    // Desired discretionary fiscal stance relative to structural neutral (-1.95%):
    // Positive counterCyclicalResponse stimulates in bust (lowers balance) and cools boom (raises balance).
    // Negative counterCyclicalResponse behaves procyclically (overspends boom, cuts bust).
    const desiredDiscretionaryImpulse =
      -rawOutputGap * 0.34 * s.counterCyclicalResponse;

    let salFlow = 0;
    let extraBondDeficitNeeded = 0;

    if (cyclicalRevenue > 0) {
      // Boom windfall: save mandated fraction into SAL; remainder absorbed into budget (or spent if procyclical)
      const mandatedSave =
        cyclicalRevenue * (s.windfallSavingRulePct / 100);
      // Cooling restraint also adds to fiscal surplus / SAL
      const restraintBonus = Math.max(0, -desiredDiscretionaryImpulse * 0.45);
      salFlow = mandatedSave + restraintBonus;
      salStock = Math.min(12.0, salStock + salFlow);
    } else if (desiredDiscretionaryImpulse > 0) {
      // Recessionary stimulus or cyclical revenue drop: draw down SAL above reserve floor first
      const availableSal = Math.max(0, salStock - s.minSalReserveFloorPct);
      const desiredDraw =
        desiredDiscretionaryImpulse + Math.max(0, -cyclicalRevenue) * 0.5;
      const actualDraw = Math.min(availableSal, desiredDraw);
      salFlow = -actualDraw;
      salStock = Math.max(0, salStock - actualDraw);
      totalSalDrawdown += actualDraw;
      extraBondDeficitNeeded = Math.max(0, desiredDraw - actualDraw);
    }

    if (salStock > salPeak) {
      salPeak = salStock;
    }

    // Structural balance reflects discretionary stance shift relative to baseline
    const structuralBalance =
      baseStructuralBalance - desiredDiscretionaryImpulse;

    // Overall budget balance includes cyclical revenue fluctuation
    const overallBalance = structuralBalance + cyclicalRevenue;

    // Market/bond-financed deficit: SAL drawdown offsets SBN issuance!
    const salOffset = salFlow < 0 ? -salFlow : 0;
    const netSurplusDivertedToSal = salFlow > 0 ? salFlow : 0;
    const marketFinancedBalance = Math.min(
      0,
      overallBalance - netSurplusDivertedToSal + salOffset - extraBondDeficitNeeded * 0.15
    );
    const marketDeficitMagnitude = Math.max(0, -marketFinancedBalance);

    if (marketDeficitMagnitude > peakMarketDeficit) {
      peakMarketDeficit = marketDeficitMagnitude;
    }

    const breachesLimit = marketDeficitMagnitude > s.statutoryDeficitLimitPct + 0.01;
    if (breachesLimit) {
      breachYearsCount += 1;
    }

    // Actual fiscal impulse transmitted to aggregate demand:
    // If rigid deficit rule forces austerity when limit is hit without SAL, impulse shrinks/reverses!
    let effectiveImpulse = desiredDiscretionaryImpulse;
    if (breachesLimit && s.counterCyclicalResponse < 0.4) {
      const forcedCut =
        (marketDeficitMagnitude - s.statutoryDeficitLimitPct) * 0.6;
      effectiveImpulse = desiredDiscretionaryImpulse - forcedCut;
    }
    // SAL drawdown prevents market yield crowding-out, preserving multiplier effectiveness
    const salCredibilityFactor = salOffset > 0.05 ? 1.08 : 1.0;
    const stabilizedGap =
      rawOutputGap +
      effectiveImpulse * s.fiscalMultiplier * salCredibilityFactor * 0.92;

    cumulativeDebtAdded += marketDeficitMagnitude;

    rawGaps.push(rawOutputGap);
    stabilizedGaps.push(stabilizedGap);
    impulses.push(effectiveImpulse);

    trajectory.push({
      year,
      label: String(year),
      phaseLabel: phase,
      rawOutputGapPct: round2(rawOutputGap),
      stabilizedOutputGapPct: round2(stabilizedGap),
      structuralBalancePct: round2(structuralBalance),
      overallBalancePct: round2(overallBalance),
      marketFinancedDeficitPct: round2(marketDeficitMagnitude),
      fiscalImpulsePct: round2(effectiveImpulse),
      salFlowPctGdp: round2(salFlow),
      salStockPctGdp: round2(salStock),
      breachesDeficitLimit: breachesLimit,
    });
  }

  // Counter-cyclical score: correlation between (-rawOutputGap) and fiscalImpulse, scaled -100..+100
  let num = 0;
  let denGap = 0;
  let denImp = 0;
  for (let i = 0; i < rawGaps.length; i += 1) {
    const target = -rawGaps[i];
    const imp = impulses[i];
    num += target * imp;
    denGap += target * target;
    denImp += imp * imp;
  }
  const denom = Math.sqrt(denGap * denImp);
  const corr = denom > 0.0001 ? num / denom : 0;
  const counterCyclicalScore = round1(clamp(corr * 100, -100, 100));

  let stanceRating: CyclicalStanceRating = "Netral / Terbatas";
  if (counterCyclicalScore >= 35 && breachYearsCount <= 1) {
    stanceRating = "Kontra-Siklis Sehat";
  } else if (counterCyclicalScore < -10 || breachYearsCount >= 3) {
    stanceRating = "Prosiklikal Rentan";
  }

  const rawVol = stdDev(rawGaps);
  const stabVol = stdDev(stabilizedGaps);
  const volatilityReductionPct =
    rawVol > 0 ? round1(((rawVol - stabVol) / rawVol) * 100) : 0;
  const deficitLimitMargin = round2(
    s.statutoryDeficitLimitPct - peakMarketDeficit
  );

  const diagnosisText = `Dengan aturan penyisihan windfall ${s.windfallSavingRulePct}% dan respon kontra-siklis ${s.counterCyclicalResponse.toFixed(2)}, Dana Stabilisasi SAL mencapai puncak ${round2(salPeak)}% PDB saat boom dan mencairkan total ${round2(totalSalDrawdown)}% PDB selama fase kontraksi. Hal ini ${volatilityReductionPct >= 0 ? "menekan" : "memperlebar"} volatilitas output gap sebesar ${Math.abs(volatilityReductionPct)}% dengan puncak defisit pembiayaan utang ${round2(peakMarketDeficit)}% PDB.`;

  const ruleAdviceText =
    stanceRating === "Prosiklikal Rentan"
      ? `Peringatan Bias Prosiklikal: ${breachYearsCount > 0 ? `tercatat ${breachYearsCount} tahun melampaui batas defisit ${s.statutoryDeficitLimitPct}% PDB dan ` : ""}belanja pemerintah gagal meredam resesi. Naikkan aturan penyisihan windfall di atas 60% serta arahkan respon kontra-siklis ke zona positif (+0,60 s.d. +1,00).`
      : stanceRating === "Netral / Terbatas"
        ? `Penyangga SAL berperan menjaga likuiditas dasar, namun ruang stabilisasi masih terbatas pada skor ${counterCyclicalScore}. Memperbesar penyisihan windfall boom akan memberi amunisi pencairan lebih longgar saat resesi.`
        : `Kaidah fiskal berjalan optimal: surplus siklikal ditabung otomatis menjadi SAL (${round2(salStock)}% PDB di akhir periode), meredam siklus boom-bust dan menjaga pembiayaan pasar tetap aman di bawah batas ${s.statutoryDeficitLimitPct}% PDB.`;

  return {
    params: s,
    terminalSalPctGdp: round2(salStock),
    salPeakPctGdp: round2(salPeak),
    totalSalDrawdownPctGdp: round2(totalSalDrawdown),
    counterCyclicalScore,
    stanceRating,
    rawOutputVolatilityPct: round2(rawVol),
    stabilizedOutputVolatilityPct: round2(stabVol),
    volatilityReductionPct,
    peakMarketDeficitPct: round2(peakMarketDeficit),
    deficitLimitMarginPct: deficitLimitMargin,
    breachYearsCount,
    cumulativeDebtAddedPctGdp: round1(cumulativeDebtAdded),
    trajectory,
    diagnosisText,
    ruleAdviceText,
  };
}

export function runFiscalStabilizationSimulation(
  input: FiscalStabilizationParams
): FiscalStabilizationResult {
  const main = runRawStabilization(input);
  const s = main.params;

  const mkBench = (
    id: FiscalStabilizationBenchmark["id"],
    label: string,
    override: Partial<FiscalStabilizationParams>
  ): FiscalStabilizationBenchmark => {
    const sim = runRawStabilization({ ...s, ...override });
    return {
      id,
      label,
      terminalSalPctGdp: sim.terminalSalPctGdp,
      counterCyclicalScore: sim.counterCyclicalScore,
      volatilityReductionPct: sim.volatilityReductionPct,
      peakMarketDeficitPct: sim.peakMarketDeficitPct,
      rating: sim.stanceRating,
    };
  };

  const policyBenchmarks: FiscalStabilizationBenchmark[] = [
    mkBench("rigid_3pct", "Aturan Kaku 3% Tanpa SAL", {
      initialSalPctGdp: 0.2,
      windfallSavingRulePct: 0,
      counterCyclicalResponse: -0.25,
      statutoryDeficitLimitPct: 3.0,
      minSalReserveFloorPct: 0.1,
    }),
    mkBench("procyclical_boom", "Belanja Prosiklikal (Habiskan Boom)", {
      windfallSavingRulePct: 0,
      counterCyclicalResponse: -0.45,
    }),
    mkBench("balanced_sal", "Kaidah Kontra-Siklis + SAL (70%)", {
      windfallSavingRulePct: 70,
      counterCyclicalResponse: 0.85,
    }),
    mkBench("chile_norway_strict", "Aturan Struktural Chili/Norwegia (90%)", {
      initialSalPctGdp: Math.max(2.5, s.initialSalPctGdp),
      windfallSavingRulePct: 90,
      counterCyclicalResponse: 1.0,
      minSalReserveFloorPct: 1.0,
    }),
  ];

  return {
    ...main,
    policyBenchmarks,
  };
}

export function buildWindfallSavingSweep(
  baseParams: FiscalStabilizationParams
): FiscalStabilizationSweepPoint[] {
  const rules = [0, 20, 40, 60, 80, 100];
  return rules.map((r) => {
    const sim = runRawStabilization({
      ...baseParams,
      windfallSavingRulePct: r,
    });
    return {
      paramValue: r,
      terminalSalPctGdp: sim.terminalSalPctGdp,
      counterCyclicalScore: sim.counterCyclicalScore,
      volatilityReductionPct: sim.volatilityReductionPct,
      peakMarketDeficitPct: sim.peakMarketDeficitPct,
    };
  });
}

export function buildCounterCyclicalSweep(
  baseParams: FiscalStabilizationParams
): FiscalStabilizationSweepPoint[] {
  const responses = [-0.5, -0.2, 0.0, 0.4, 0.8, 1.1];
  return responses.map((resp) => {
    const sim = runRawStabilization({
      ...baseParams,
      counterCyclicalResponse: resp,
    });
    return {
      paramValue: resp,
      terminalSalPctGdp: sim.terminalSalPctGdp,
      counterCyclicalScore: sim.counterCyclicalScore,
      volatilityReductionPct: sim.volatilityReductionPct,
      peakMarketDeficitPct: sim.peakMarketDeficitPct,
    };
  });
}

export function loadSavedFiscalStabilizationScenarios(): SavedFiscalStabilizationScenario[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_FISCAL_SAL_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveFiscalStabilizationScenario(
  name: string,
  activeCase: FiscalStabilizationCaseStudy,
  params: FiscalStabilizationParams,
  result: FiscalStabilizationResult
): SavedFiscalStabilizationScenario[] {
  const existing = loadSavedFiscalStabilizationScenarios();
  const nextItem: SavedFiscalStabilizationScenario = {
    id: `sal_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name,
    caseId: activeCase.id,
    caseLabel: activeCase.shortLabel,
    params: { ...params },
    terminalSalPctGdp: result.terminalSalPctGdp,
    counterCyclicalScore: result.counterCyclicalScore,
    volatilityReductionPct: result.volatilityReductionPct,
    stanceRating: result.stanceRating,
    createdAt: new Date().toISOString(),
  };
  const updated = [nextItem, ...existing].slice(0, 6);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(
        STORAGE_FISCAL_SAL_KEY,
        JSON.stringify(updated)
      );
    } catch {
      // ignore storage errors
    }
  }
  return updated;
}

export function deleteFiscalStabilizationScenario(
  id: string
): SavedFiscalStabilizationScenario[] {
  const next = loadSavedFiscalStabilizationScenarios().filter(
    (s) => s.id !== id
  );
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_FISCAL_SAL_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }
  return next;
}

export function clearFiscalStabilizationScenarios(): SavedFiscalStabilizationScenario[] {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(STORAGE_FISCAL_SAL_KEY);
    } catch {
      // ignore storage errors
    }
  }
  return [];
}

export type ExternalShockId =
  | "baseline_cycle"
  | "commodity_supercycle"
  | "global_recession"
  | "stagflation_pressure";

export interface ExternalShockTemplate {
  id: ExternalShockId;
  label: string;
  shortLabel: string;
  description: string;
  cycleShockAmplitudePct: number;
  revenueCycleElasticity: number;
  fiscalMultiplierOverride?: number;
}

export const EXTERNAL_SHOCK_TEMPLATES: ExternalShockTemplate[] = [
  {
    id: "baseline_cycle",
    label: "Siklus Normal (±3,2% PDB)",
    shortLabel: "Normal ±3,2%",
    description:
      "Fluktuasi siklus bisnis moderat dengan elastisitas pajak standar 1,15x.",
    cycleShockAmplitudePct: 3.2,
    revenueCycleElasticity: 1.15,
  },
  {
    id: "commodity_supercycle",
    label: "Gejolak Komoditas Ekstrem (±4,8% PDB)",
    shortLabel: "Komoditas ±4,8%",
    description:
      "Boom–bust harga batu bara, nikel, dan CPO tajam dengan sensitivitas PNBP & PPh tinggi (1,45x).",
    cycleShockAmplitudePct: 4.8,
    revenueCycleElasticity: 1.45,
  },
  {
    id: "global_recession",
    label: "Guncangan Krisis / Resesi Global (±5,6% PDB)",
    shortLabel: "Krisis ±5,6%",
    description:
      "Kontraksi eksternal dalam menguji kecukupan kas SAL dan batas defisit 3% PDB.",
    cycleShockAmplitudePct: 5.6,
    revenueCycleElasticity: 1.35,
    fiscalMultiplierOverride: 1.25,
  },
  {
    id: "stagflation_pressure",
    label: "Tekanan Stagnasi & Multiplier Lemah (±4,0% PDB)",
    shortLabel: "Stagnasi ±4,0%",
    description:
      "Perlambatan berkepanjangan ketika pengganda fiskal tertahan di 0,80x akibat tekanan suku bunga.",
    cycleShockAmplitudePct: 4.0,
    revenueCycleElasticity: 1.05,
    fiscalMultiplierOverride: 0.8,
  },
];

export interface ScenarioComparisonSlotInput {
  id: string;
  title: string;
  shockLabel: string;
  color: string;
  params: FiscalStabilizationParams;
}

export interface ScenarioComparisonEntry {
  id: string;
  title: string;
  shockLabel: string;
  color: string;
  result: FiscalStabilizationResult;
}

export interface MultiScenarioComparisonResult {
  entries: ScenarioComparisonEntry[];
  years: string[];
  lowestPeakDeficitId: string;
  strongestStabilizerId: string;
  highestTerminalSalId: string;
  leastBreachYearsId: string;
  summaryInsightText: string;
}

export const COMPARISON_SERIES_COLORS = [
  "#006BA2",
  "#B45309",
  "#E3120B",
  "#146C43",
] as const;

export function buildShockScenarioParams(
  baseParams: FiscalStabilizationParams,
  shockId: ExternalShockId
): FiscalStabilizationParams {
  const tpl =
    EXTERNAL_SHOCK_TEMPLATES.find((t) => t.id === shockId) ??
    EXTERNAL_SHOCK_TEMPLATES[0];
  return sanitizeParams({
    ...baseParams,
    cycleShockAmplitudePct: tpl.cycleShockAmplitudePct,
    revenueCycleElasticity: tpl.revenueCycleElasticity,
    fiscalMultiplier:
      tpl.fiscalMultiplierOverride ?? baseParams.fiscalMultiplier,
  });
}

export function buildDefaultComparisonSlots(
  activeParams: FiscalStabilizationParams
): ScenarioComparisonSlotInput[] {
  return [
    {
      id: "slot_active",
      title: "Skenario A: Konfigurasi Aktif",
      shockLabel: `Siklus ±${round1(activeParams.cycleShockAmplitudePct)}% PDB`,
      color: COMPARISON_SERIES_COLORS[0],
      params: sanitizeParams(activeParams),
    },
    {
      id: "slot_commodity",
      title: "Skenario B: Gejolak Komoditas",
      shockLabel: "Komoditas ±4,8% PDB",
      color: COMPARISON_SERIES_COLORS[1],
      params: buildShockScenarioParams(activeParams, "commodity_supercycle"),
    },
    {
      id: "slot_crisis",
      title: "Skenario C: Resesi Global",
      shockLabel: "Krisis ±5,6% PDB",
      color: COMPARISON_SERIES_COLORS[2],
      params: buildShockScenarioParams(activeParams, "global_recession"),
    },
  ];
}

export function compareMultiScenarios(
  slots: ScenarioComparisonSlotInput[]
): MultiScenarioComparisonResult {
  const boundedSlots = slots.slice(0, 4);
  const entries: ScenarioComparisonEntry[] = boundedSlots.map((slot, idx) => ({
    id: slot.id,
    title: slot.title,
    shockLabel: slot.shockLabel,
    color: slot.color || COMPARISON_SERIES_COLORS[idx % COMPARISON_SERIES_COLORS.length],
    result: runFiscalStabilizationSimulation(slot.params),
  }));

  if (entries.length === 0) {
    return {
      entries: [],
      years: CYCLE_PROFILE.map((_, i) => String(2025 + i)),
      lowestPeakDeficitId: "",
      strongestStabilizerId: "",
      highestTerminalSalId: "",
      leastBreachYearsId: "",
      summaryInsightText:
        "Tambahkan minimal dua skenario untuk membandingkan lintasan defisit di bawah berbagai guncangan eksternal.",
    };
  }

  let lowestPeak = entries[0];
  let strongestStab = entries[0];
  let highestSal = entries[0];
  let leastBreach = entries[0];

  for (const entry of entries) {
    if (
      entry.result.peakMarketDeficitPct < lowestPeak.result.peakMarketDeficitPct
    ) {
      lowestPeak = entry;
    }
    if (
      entry.result.volatilityReductionPct >
      strongestStab.result.volatilityReductionPct
    ) {
      strongestStab = entry;
    }
    if (
      entry.result.terminalSalPctGdp > highestSal.result.terminalSalPctGdp
    ) {
      highestSal = entry;
    }
    if (
      entry.result.breachYearsCount < leastBreach.result.breachYearsCount ||
      (entry.result.breachYearsCount === leastBreach.result.breachYearsCount &&
        entry.result.peakMarketDeficitPct <
          leastBreach.result.peakMarketDeficitPct)
    ) {
      leastBreach = entry;
    }
  }

  const maxPeak = entries.reduce(
    (acc, cur) =>
      cur.result.peakMarketDeficitPct > acc.result.peakMarketDeficitPct
        ? cur
        : acc,
    entries[0]
  );

  const spreadPct = round2(
    maxPeak.result.peakMarketDeficitPct - lowestPeak.result.peakMarketDeficitPct
  );

  const summaryInsightText = `Perbandingan ${entries.length} skenario menunjukkan rentang puncak defisit pembiayaan utang sebesar ${spreadPct}% PDB — terendah pada "${lowestPeak.title}" (${lowestPeak.result.peakMarketDeficitPct}% PDB, ${lowestPeak.result.breachYearsCount} thn melewati batas) dan tertinggi pada "${maxPeak.title}" (${maxPeak.result.peakMarketDeficitPct}% PDB, ${maxPeak.result.breachYearsCount} thn melampaui batas). Redaman volatilitas output terkuat dicapai oleh "${strongestStab.title}" (${strongestStab.result.volatilityReductionPct}%).`;

  return {
    entries,
    years: entries[0].result.trajectory.map((pt) => pt.label),
    lowestPeakDeficitId: lowestPeak.id,
    strongestStabilizerId: strongestStab.id,
    highestTerminalSalId: highestSal.id,
    leastBreachYearsId: leastBreach.id,
    summaryInsightText,
  };
}

