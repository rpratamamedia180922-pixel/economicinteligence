export interface FiscalRuleParams {
  initialDebtPctGdp: number; // 20 - 95 % PDB stok utang awal (RI ~39.5%, batas UU 60%)
  structuralDeficitPctGdp: number; // 0.5 - 5.0 % PDB defisit struktural (saat output gap = 0)
  outputGapPct: number; // -5.0 - +4.0 % PDB selisih PDB aktual thd potensial
  cyclicalBudgetSensitivity: number; // 0.15 - 0.55 sensitivitas anggaran terhadap output gap
  nominalGdpGrowthPct: number; // 2.0 - 11.0 % pertumbuhan PDB nominal tahunan
  effectiveInterestRatePct: number; // 3.0 - 10.0 % biaya bunga rata-rata utang
  fiscalConsolidationStepPct: number; // 0.0 - 0.6 % PDB/thn kecepatan konsolidasi menuju batas 2,2%
  escapeClauseThresholdGapPct: number; // -6.0 - -1.5 % PDB ambang output gap pemicu klausul escape
  horizonYears: number; // 5 - 20 tahun horizon uji kepatuhan fiskal
}

export type FiscalComplianceStatus =
  | "Patuh UU (Zona Aman 3% & 60%)"
  | "Waspada (Ruang Sempit / Escape)"
  | "Melanggar Aturan (Breach 3% / 60%)";

export interface FiscalRuleYearPoint {
  year: number;
  label: string;
  outputGapPct: number;
  structuralDeficitPct: number;
  cyclicalDeficitPct: number;
  headlineDeficitPct: number;
  debtToGdpPct: number;
  interestBurdenPct: number;
  primaryBalancePct: number; // + surplus, - deficit
  escapeClauseActive: boolean;
  breaches3Pct: boolean;
  breaches60Pct: boolean;
}

export interface FiscalRuleSweepPoint {
  paramValue: number;
  year1HeadlineDeficitPct: number;
  terminalDebtPctGdp: number;
  impliedSteadyStateDebtPct: number;
  breachYearsTotal: number;
}

export interface FiscalRuleBenchmark {
  id: "strict_uu" | "growth_dividend" | "stagnation_breach" | "escape_return";
  label: string;
  year1HeadlineDeficitPct: number;
  peakDebtPctGdp: number;
  impliedSteadyStateDebtPct: number;
  breachYearsTotal: number;
  status: FiscalComplianceStatus;
}

export interface FiscalRulePreset {
  id: string;
  label: string;
  description: string;
  params: FiscalRuleParams;
}

export interface FiscalRuleCaseStudy {
  id: string;
  shortLabel: string;
  episode: string;
  categoryTag: "Indonesia (APBN)" | "Ilustrasi Teori Klasik";
  period: string;
  contextSummary: string;
  fiscalLesson: string;
  params: FiscalRuleParams;
}

export interface SavedFiscalRuleScenario {
  id: string;
  name: string;
  caseId: string;
  caseLabel: string;
  params: FiscalRuleParams;
  year1HeadlineDeficitPct: number;
  terminalDebtPctGdp: number;
  impliedSteadyStateDebtPct: number;
  complianceStatus: FiscalComplianceStatus;
  createdAt: string;
}

export interface FiscalRuleResult {
  params: FiscalRuleParams;
  year1StructuralDeficitPct: number;
  year1CyclicalDeficitPct: number;
  year1HeadlineDeficitPct: number;
  year1HeadroomTo3Pct: number;
  impliedSteadyStateDebtPct: number;
  requiredMaxDeficitFor60Pct: number;
  terminalDebtPctGdp: number;
  peakDebtPctGdp: number;
  peakHeadlineDeficitPct: number;
  debtHeadroomTo60Pct: number;
  yearsBreaching3Pct: number;
  yearsBreaching60Pct: number;
  escapeClauseTriggeredYears: number;
  complianceStatus: FiscalComplianceStatus;
  trajectory: FiscalRuleYearPoint[];
  regimeComparison: FiscalRuleBenchmark[];
  diagnosisText: string;
  statutoryAdviceText: string;
}

export const STATUTORY_DEFICIT_LIMIT = 3.0;
export const STATUTORY_DEBT_CEILING = 60.0;
const STORAGE_FISCAL_RULE_KEY = "ei_fiscal_rule_3_60_scenarios_v1";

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

export const DEFAULT_FISCAL_RULE_PARAMS: FiscalRuleParams = {
  initialDebtPctGdp: 39.5,
  structuralDeficitPctGdp: 2.3,
  outputGapPct: -0.4,
  cyclicalBudgetSensitivity: 0.3,
  nominalGdpGrowthPct: 7.6,
  effectiveInterestRatePct: 6.4,
  fiscalConsolidationStepPct: 0.1,
  escapeClauseThresholdGapPct: -3.0,
  horizonYears: 10,
};

export const FISCAL_RULE_PRESETS: FiscalRulePreset[] = [
  {
    id: "ri_uu_normal_compliance",
    label: "Kepatuhan Normal UU 17/2003 (2,3% PDB)",
    description:
      "Posisi RI dengan utang awal 39,5%, defisit struktural 2,3% PDB, dan pertumbuhan nominal 7,6% yang menjaga utang jauh di bawah 60%.",
    params: { ...DEFAULT_FISCAL_RULE_PARAMS },
  },
  {
    id: "escape_clause_crisis_return",
    label: "Klausul Escape Krisis & Konsolidasi 0,5%/thn",
    description:
      "Guncangan output gap −4,2% PDB memicu relaksasi defisit di atas 3% selama pemulihan awal lalu kembali patuh lewat konsolidasi bertahap.",
    params: {
      ...DEFAULT_FISCAL_RULE_PARAMS,
      structuralDeficitPctGdp: 3.4,
      outputGapPct: -4.2,
      nominalGdpGrowthPct: 4.8,
      fiscalConsolidationStepPct: 0.45,
      escapeClauseThresholdGapPct: -3.0,
    },
  },
  {
    id: "maastricht_exact_3_60",
    label: "Ekuilibrium Maastricht (Defisit 3% & g = 5,2%)",
    description:
      "Pertumbuhan nominal 5,2% dengan defisit persis 3,0% membawa stok utang konvergen menuju ambang kritis 60% PDB.",
    params: {
      ...DEFAULT_FISCAL_RULE_PARAMS,
      initialDebtPctGdp: 54.0,
      structuralDeficitPctGdp: 3.0,
      outputGapPct: 0.0,
      nominalGdpGrowthPct: 5.2,
      effectiveInterestRatePct: 5.5,
      fiscalConsolidationStepPct: 0.0,
    },
  },
  {
    id: "low_growth_debt_breach",
    label: "Jebakan Stagnasi (g = 3,5% & Defisit 3,6%)",
    description:
      "Pertumbuhan nominal melambat dengan defisit melampaui 3%, mendorong rasio utang menembus batas hukum 60% PDB.",
    params: {
      ...DEFAULT_FISCAL_RULE_PARAMS,
      initialDebtPctGdp: 52.0,
      structuralDeficitPctGdp: 3.6,
      outputGapPct: -1.2,
      nominalGdpGrowthPct: 3.5,
      effectiveInterestRatePct: 7.2,
      fiscalConsolidationStepPct: 0.0,
    },
  },
  {
    id: "proactive_structural_surplus",
    label: "Disiplin Struktural Ketat (Defisit 1,6% PDB)",
    description:
      "Menjaga ruang fiskal lebar dari ambang 3% sehingga automatic stabilizer aman saat ekonomi melemah.",
    params: {
      ...DEFAULT_FISCAL_RULE_PARAMS,
      structuralDeficitPctGdp: 1.6,
      outputGapPct: 0.2,
      fiscalConsolidationStepPct: 0.15,
    },
  },
];

export const FISCAL_RULE_CASE_STUDIES: FiscalRuleCaseStudy[] = [
  {
    id: "ri_uu_17_2003_baseline",
    shortLabel: "RI UU 17/2003: Kepatuhan APBN 3% & 60% PDB",
    episode: "Indonesia (APBN) — Disiplin Batas Defisit 3% & Utang 60% PDB",
    categoryTag: "Indonesia (APBN)",
    period: "2004–2025",
    contextSummary:
      "Pasal 12 ayat (3) UU No. 17/2003 dan PP 23/2003 membatasi defisit APBN gabungan maksimal 3,0% PDB dan kumulatif utang pemerintah maksimal 60% PDB, menjaga rasio utang RI di kisaran 38%–40% PDB.",
    fiscalLesson:
      "Dengan pertumbuhan nominal 7%–8%, batas defisit 3% secara matematis membuat utang konvergen ke ~40%–43% PDB, memberikan margin aman ~20 poin di bawah plafon 60%.",
    params: { ...DEFAULT_FISCAL_RULE_PARAMS },
  },
  {
    id: "ri_perppu_1_2020_return",
    shortLabel: "RI Perppu 1/2020: Escape Clause & Konsolidasi 2023",
    episode: "Indonesia (APBN) — Relaksasi Defisit >3% Selama Krisis Pandemi",
    categoryTag: "Indonesia (APBN)",
    period: "2020–2023",
    contextSummary:
      "Untuk menyelamatkan ekonomi saat output gap anjlok tajam, Perppu 1/2020 menangguhkan batas 3% sementara (defisit sempat 6,14% PDB pada 2020) sebelum konsolidasi mengembalikan defisit ke 2,35% pada 2022.",
    fiscalLesson:
      "Klausul escape hanya kredibel bila dipasangkan dengan jalur konsolidasi bertahap yang jelas agar lonjakan utang darurat tidak bersifat permanen.",
    params: {
      ...DEFAULT_FISCAL_RULE_PARAMS,
      initialDebtPctGdp: 38.5,
      structuralDeficitPctGdp: 3.6,
      outputGapPct: -4.2,
      nominalGdpGrowthPct: 5.5,
      effectiveInterestRatePct: 6.6,
      fiscalConsolidationStepPct: 0.45,
      escapeClauseThresholdGapPct: -3.0,
      horizonYears: 10,
    },
  },
  {
    id: "maastricht_domar_identity",
    shortLabel: "Matematika Domar & Maastricht: Mengapa 3% & 60%?",
    episode: "Teori Klasik Keuangan Publik — Hubungan Steady-State b* = d·(1+g)/g",
    categoryTag: "Ilustrasi Teori Klasik",
    period: "1992 / Klasik",
    contextSummary:
      "Perjanjian Maastricht menurunkan batas defisit 3% dan utang 60% dari asumsi pertumbuhan nominal jangka panjang Eropa sebesar 5% (3% / 0,05 = 60%). Jika pertumbuhan nominal berubah, titik keseimbangan utang ikut bergeser.",
    fiscalLesson:
      "Batas 3% tidak otomatis menjamin utang di bawah 60% bila pertumbuhan nominal turun di bawah 5%—dalam stagnasi, negara harus memangkas defisit ke bawah 2%.",
    params: {
      initialDebtPctGdp: 56.0,
      structuralDeficitPctGdp: 3.0,
      outputGapPct: 0.0,
      cyclicalBudgetSensitivity: 0.35,
      nominalGdpGrowthPct: 5.2,
      effectiveInterestRatePct: 5.2,
      fiscalConsolidationStepPct: 0.0,
      escapeClauseThresholdGapPct: -3.0,
      horizonYears: 15,
    },
  },
  {
    id: "low_growth_structural_breach",
    shortLabel: "Risiko Stagnasi: Pelanggaran Plafon 60% Saat Pertumbuhan Rendah",
    episode: "Teori Klasik Aturan Fiskal — Sensitivitas Debt-to-GDP terhadap Perlambatan g",
    categoryTag: "Ilustrasi Teori Klasik",
    period: "Uji Stres Struktural",
    contextSummary:
      "Ketika pertumbuhan nominal tertekan di 3,5% sementara belanja kaku menahan defisit struktural di 3,6% PDB tanpa konsolidasi, efek bola salju bunga mendorong utang melewati 60% dalam beberapa tahun.",
    fiscalLesson:
      "Menjaga ruang defisit struktural di kisaran 1,5%–2,2% saat ekonomi normal melindungi kepatuhan plafon 60% ketika guncangan pertumbuhan terjadi.",
    params: {
      initialDebtPctGdp: 53.0,
      structuralDeficitPctGdp: 3.6,
      outputGapPct: -1.5,
      cyclicalBudgetSensitivity: 0.32,
      nominalGdpGrowthPct: 3.5,
      effectiveInterestRatePct: 7.0,
      fiscalConsolidationStepPct: 0.0,
      escapeClauseThresholdGapPct: -3.5,
      horizonYears: 12,
    },
  },
];

function sanitizeParams(input: FiscalRuleParams): FiscalRuleParams {
  return {
    initialDebtPctGdp: clamp(input.initialDebtPctGdp, 20, 95),
    structuralDeficitPctGdp: clamp(input.structuralDeficitPctGdp, 0.5, 5.0),
    outputGapPct: clamp(input.outputGapPct, -5.0, 4.0),
    cyclicalBudgetSensitivity: clamp(input.cyclicalBudgetSensitivity, 0.15, 0.55),
    nominalGdpGrowthPct: clamp(input.nominalGdpGrowthPct, 2.0, 11.0),
    effectiveInterestRatePct: clamp(input.effectiveInterestRatePct, 3.0, 10.0),
    fiscalConsolidationStepPct: clamp(input.fiscalConsolidationStepPct, 0.0, 0.6),
    escapeClauseThresholdGapPct: clamp(input.escapeClauseThresholdGapPct, -6.0, -1.5),
    horizonYears: Math.round(clamp(input.horizonYears, 5, 20)),
  };
}

function runRawRule(
  input: FiscalRuleParams
): Omit<FiscalRuleResult, "regimeComparison"> {
  const s = sanitizeParams(input);
  const g = s.nominalGdpGrowthPct / 100;
  const r = s.effectiveInterestRatePct / 100;

  let debt = s.initialDebtPctGdp;
  let structuralDef = s.structuralDeficitPctGdp;
  let gap = s.outputGapPct;

  let peakDebt = debt;
  let peakHeadlineDef = 0;
  let yearsBreaching3Pct = 0;
  let yearsBreaching60Pct = 0;
  let escapeClauseTriggeredYears = 0;

  const trajectory: FiscalRuleYearPoint[] = [];

  for (let y = 1; y <= s.horizonYears; y += 1) {
    // Output gap mean-reverts smoothly toward 0 over ~4 years
    const gapY = y === 1 ? gap : gap * 0.68;
    gap = gapY;

    const escapeActive = gapY <= s.escapeClauseThresholdGapPct;
    if (escapeActive) {
      escapeClauseTriggeredYears += 1;
    }

    // Consolidation path brings structural deficit toward 2.0% ceiling when step > 0
    if (y > 1 && s.fiscalConsolidationStepPct > 0) {
      const targetAnchor = Math.min(2.2, s.structuralDeficitPctGdp);
      if (structuralDef > targetAnchor) {
        structuralDef = Math.max(
          targetAnchor,
          structuralDef - s.fiscalConsolidationStepPct
        );
      }
    }

    // Headline Deficit = Structural Deficit + Cyclical Deficit (-outputGap * sensitivity)
    const cyclicalDef = -gapY * s.cyclicalBudgetSensitivity;
    const headlineDef = Math.max(-1.0, structuralDef + cyclicalDef);

    const interestBurden = debt * r;
    // Overall balance = -headlineDef = primaryBalance - interestBurden => primaryBalance = interestBurden - headlineDef
    const primaryBalance = interestBurden - headlineDef;

    if (headlineDef > peakHeadlineDef) {
      peakHeadlineDef = headlineDef;
    }

    const breaches3 = headlineDef > STATUTORY_DEFICIT_LIMIT + 0.005;
    if (breaches3) {
      yearsBreaching3Pct += 1;
    }

    // Debt evolution: b_{t} = b_{t-1} / (1 + g) + d_{t}
    const nextDebt = clamp(debt / (1 + g) + headlineDef, 5, 160);
    if (nextDebt > peakDebt) {
      peakDebt = nextDebt;
    }

    const breaches60 = nextDebt > STATUTORY_DEBT_CEILING + 0.01;
    if (breaches60) {
      yearsBreaching60Pct += 1;
    }

    trajectory.push({
      year: 2024 + y,
      label: String(2024 + y),
      outputGapPct: round2(gapY),
      structuralDeficitPct: round2(structuralDef),
      cyclicalDeficitPct: round2(cyclicalDef),
      headlineDeficitPct: round2(headlineDef),
      debtToGdpPct: round2(nextDebt),
      interestBurdenPct: round2(interestBurden),
      primaryBalancePct: round2(primaryBalance),
      escapeClauseActive: escapeActive,
      breaches3Pct: breaches3,
      breaches60Pct: breaches60,
    });

    debt = nextDebt;
  }

  const y1 = trajectory[0];
  const terminalDebt = trajectory[trajectory.length - 1].debtToGdpPct;

  // Domar / Maastricht steady-state debt under Year-1/terminal structural deficit & nominal growth
  const anchorDeficit = trajectory[trajectory.length - 1].structuralDeficitPct;
  const impliedSteadyStateDebt = round1((anchorDeficit * (1 + g)) / Math.max(0.01, g));
  const requiredMaxDeficitFor60 = round2(
    STATUTORY_DEBT_CEILING * (g / (1 + g))
  );

  const year1Headroom = round2(STATUTORY_DEFICIT_LIMIT - y1.headlineDeficitPct);
  const debtHeadroom = round2(STATUTORY_DEBT_CEILING - peakDebt);

  let complianceStatus: FiscalComplianceStatus =
    "Patuh UU (Zona Aman 3% & 60%)";
  if (
    yearsBreaching60Pct > 0 ||
    (yearsBreaching3Pct > 0 && escapeClauseTriggeredYears === 0) ||
    yearsBreaching3Pct >= 4
  ) {
    complianceStatus = "Melanggar Aturan (Breach 3% / 60%)";
  } else if (
    yearsBreaching3Pct > 0 ||
    year1Headroom < 0.35 ||
    debtHeadroom < 8.0
  ) {
    complianceStatus = "Waspada (Ruang Sempit / Escape)";
  }

  const diagnosisText = `Pada Tahun 1, defisit struktural ${round2(y1.structuralDeficitPct)}% PDB ditambah komponen siklikal ${y1.cyclicalDeficitPct >= 0 ? "+" : "−"}${round2(Math.abs(y1.cyclicalDeficitPct))}% PDB menghasilkan defisit aktual ${round2(y1.headlineDeficitPct)}% PDB (sisa ruang ke batas 3%: ${year1Headroom >= 0 ? "+" : "−"}${round2(Math.abs(year1Headroom))}%). Dengan pertumbuhan nominal ${s.nominalGdpGrowthPct}%, utang bergerak dari ${s.initialDebtPctGdp}% menuju ${terminalDebt}% PDB (titik keseimbangan Domar ${impliedSteadyStateDebt}% PDB).`;

  const statutoryAdviceText =
    complianceStatus === "Melanggar Aturan (Breach 3% / 60%)"
      ? `Peringatan Kepatuhan UU Keuangan Negara: simulasi mencatat ${yearsBreaching3Pct} tahun di atas batas defisit 3% dan ${yearsBreaching60Pct} tahun di atas plafon utang 60% PDB. Dengan pertumbuhan nominal ${s.nominalGdpGrowthPct}%, batas defisit maksimum untuk menahan utang di bawah 60% adalah ${requiredMaxDeficitFor60}% PDB.`
      : complianceStatus === "Waspada (Ruang Sempit / Escape)"
        ? `Ruang kepatuhan relatif sempit${escapeClauseTriggeredYears > 0 ? ` (klausul escape krisis aktif ${escapeClauseTriggeredYears} tahun)` : ""}. Pastikan kecepatan konsolidasi ≥ 0,3% PDB/tahun setelah guncangan mereda agar utang tidak mendekati plafon 60%.`
        : `Postur APBN patuh penuh terhadap aturan 3% & 60% UU Keuangan Negara: stok utang tetap jauh di bawah plafon 60% dengan margin keamanan ${debtHeadroom}% PDB dan kapasitas stabilisator siklikal tetap terjaga.`;

  return {
    params: s,
    year1StructuralDeficitPct: y1.structuralDeficitPct,
    year1CyclicalDeficitPct: y1.cyclicalDeficitPct,
    year1HeadlineDeficitPct: y1.headlineDeficitPct,
    year1HeadroomTo3Pct: year1Headroom,
    impliedSteadyStateDebtPct: impliedSteadyStateDebt,
    requiredMaxDeficitFor60Pct: requiredMaxDeficitFor60,
    terminalDebtPctGdp: terminalDebt,
    peakDebtPctGdp: round2(peakDebt),
    peakHeadlineDeficitPct: round2(peakHeadlineDef),
    debtHeadroomTo60Pct: debtHeadroom,
    yearsBreaching3Pct,
    yearsBreaching60Pct,
    escapeClauseTriggeredYears,
    complianceStatus,
    trajectory,
    diagnosisText,
    statutoryAdviceText,
  };
}

export function runFiscalRuleSimulation(
  input: FiscalRuleParams
): FiscalRuleResult {
  const main = runRawRule(input);
  const s = main.params;

  const mkBench = (
    id: FiscalRuleBenchmark["id"],
    label: string,
    override: Partial<FiscalRuleParams>
  ): FiscalRuleBenchmark => {
    const sim = runRawRule({ ...s, ...override });
    return {
      id,
      label,
      year1HeadlineDeficitPct: sim.year1HeadlineDeficitPct,
      peakDebtPctGdp: sim.peakDebtPctGdp,
      impliedSteadyStateDebtPct: sim.impliedSteadyStateDebtPct,
      breachYearsTotal: sim.yearsBreaching3Pct + sim.yearsBreaching60Pct,
      status: sim.complianceStatus,
    };
  };

  const regimeComparison: FiscalRuleBenchmark[] = [
    mkBench("strict_uu", "Kepatuhan Ketat UU 17/2003 (2,0% PDB)", {
      structuralDeficitPctGdp: 2.0,
      outputGapPct: 0.0,
      fiscalConsolidationStepPct: 0.1,
    }),
    mkBench("growth_dividend", "Batas Atas 3,0% & Pertumbuhan 7,5%", {
      structuralDeficitPctGdp: 3.0,
      outputGapPct: 0.0,
      nominalGdpGrowthPct: 7.5,
      fiscalConsolidationStepPct: 0.0,
    }),
    mkBench("stagnation_breach", "Stagnasi g = 3,5% & Defisit 3,6%", {
      structuralDeficitPctGdp: 3.6,
      nominalGdpGrowthPct: 3.5,
      fiscalConsolidationStepPct: 0.0,
    }),
    mkBench("escape_return", "Klausul Escape (−4%) + Konsolidasi", {
      structuralDeficitPctGdp: 3.5,
      outputGapPct: -4.0,
      fiscalConsolidationStepPct: 0.45,
      escapeClauseThresholdGapPct: -3.0,
    }),
  ];

  return {
    ...main,
    regimeComparison,
  };
}

export function buildStructuralDeficitSweep(
  baseParams: FiscalRuleParams
): FiscalRuleSweepPoint[] {
  const deficits = [1.0, 1.5, 2.0, 2.5, 3.0, 3.8];
  return deficits.map((d) => {
    const sim = runRawRule({
      ...baseParams,
      structuralDeficitPctGdp: d,
      fiscalConsolidationStepPct: 0,
    });
    return {
      paramValue: d,
      year1HeadlineDeficitPct: sim.year1HeadlineDeficitPct,
      terminalDebtPctGdp: sim.terminalDebtPctGdp,
      impliedSteadyStateDebtPct: sim.impliedSteadyStateDebtPct,
      breachYearsTotal: sim.yearsBreaching3Pct + sim.yearsBreaching60Pct,
    };
  });
}

export function buildNominalGrowthSweep(
  baseParams: FiscalRuleParams
): FiscalRuleSweepPoint[] {
  const growthRates = [3.0, 4.5, 6.0, 7.5, 9.0, 10.5];
  return growthRates.map((g) => {
    const sim = runRawRule({
      ...baseParams,
      nominalGdpGrowthPct: g,
    });
    return {
      paramValue: g,
      year1HeadlineDeficitPct: sim.year1HeadlineDeficitPct,
      terminalDebtPctGdp: sim.terminalDebtPctGdp,
      impliedSteadyStateDebtPct: sim.impliedSteadyStateDebtPct,
      breachYearsTotal: sim.yearsBreaching3Pct + sim.yearsBreaching60Pct,
    };
  });
}

export function loadSavedFiscalRuleScenarios(): SavedFiscalRuleScenario[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_FISCAL_RULE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveFiscalRuleScenario(
  name: string,
  activeCase: FiscalRuleCaseStudy,
  params: FiscalRuleParams,
  result: FiscalRuleResult
): SavedFiscalRuleScenario[] {
  const existing = loadSavedFiscalRuleScenarios();
  const nextItem: SavedFiscalRuleScenario = {
    id: `frule_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name,
    caseId: activeCase.id,
    caseLabel: activeCase.shortLabel,
    params: { ...params },
    year1HeadlineDeficitPct: result.year1HeadlineDeficitPct,
    terminalDebtPctGdp: result.terminalDebtPctGdp,
    impliedSteadyStateDebtPct: result.impliedSteadyStateDebtPct,
    complianceStatus: result.complianceStatus,
    createdAt: new Date().toISOString(),
  };
  const updated = [nextItem, ...existing].slice(0, 6);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(
        STORAGE_FISCAL_RULE_KEY,
        JSON.stringify(updated)
      );
    } catch {
      // ignore storage errors
    }
  }
  return updated;
}

export function deleteFiscalRuleScenario(
  id: string
): SavedFiscalRuleScenario[] {
  const next = loadSavedFiscalRuleScenarios().filter((s) => s.id !== id);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(
        STORAGE_FISCAL_RULE_KEY,
        JSON.stringify(next)
      );
    } catch {
      // ignore storage errors
    }
  }
  return next;
}

export function clearFiscalRuleScenarios(): SavedFiscalRuleScenario[] {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(STORAGE_FISCAL_RULE_KEY);
    } catch {
      // ignore storage errors
    }
  }
  return [];
}
