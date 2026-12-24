export interface FiscalSpaceParams {
  initialDebtPct: number; // 15 - 120 % PDB
  primaryBalancePct: number; // -6.0 to +4.0 % PDB (negatif = defisit primer)
  effectiveYieldPct: number; // 3.0 - 10.5 % (kupon/yield rata-rata SBN)
  nominalGrowthPct: number; // 2.0 - 12.0 % (pertumbuhan PDB nominal g)
  stateRevenuePct: number; // 9.0 - 35.0 % PDB (pendapatan negara APBN)
  mandatorySpendingPct: number; // 5.0 - 22.0 % PDB (belanja mengikat: pegawai/TKDD/subsidi)
  fxDebtSharePct: number; // 0 - 60 % (pangsa utang berdenominasi valas)
  fxDepreciationPct: number; // -5.0 to +15.0 %/tahun (pelemahan kurs Rupiah)
  yieldSensitivityBps: number; // 0 - 15 bps kenaikan yield per +1% utang di atas 45% PDB
}

export type FiscalSpaceRating =
  | "Luas (Sustainable)"
  | "Menyempit (Waspada)"
  | "Terbatas / Tertekan";

export interface FiscalSpaceYearPoint {
  year: number;
  label: string;
  debtToGdpPct: number;
  stressDebtToGdpPct: number;
  effectiveYieldPct: number;
  interestPaymentPct: number;
  primaryBalancePct: number;
  overallBalancePct: number;
  interestToRevenuePct: number;
  discretionarySpacePct: number;
  fxValuationImpactPct: number;
  breachesDeficitLimit: boolean;
}

export interface FiscalSpaceMatrixRow {
  primaryBalancePct: number;
  cells: Array<{
    nominalGrowthPct: number;
    terminalDebtPct: number;
    isSustainable: boolean;
  }>;
}

export interface FiscalSpaceSweepPoint {
  paramValuePct: number;
  terminalDebtPct: number;
  terminalInterestToRevPct: number;
  terminalDiscretionarySpacePct: number;
  terminalOverallBalancePct: number;
}

export interface FiscalSpacePreset {
  id: string;
  label: string;
  description: string;
  params: FiscalSpaceParams;
}

export interface FiscalSpaceCaseStudy {
  id: string;
  shortLabel: string;
  episode: string;
  categoryTag: "Indonesia (APBN)" | "Ilustrasi Teori Klasik";
  period: string;
  contextSummary: string;
  fiscalLesson: string;
  params: FiscalSpaceParams;
}

export interface SavedFiscalSpaceScenario {
  id: string;
  name: string;
  caseId: string;
  caseLabel: string;
  params: FiscalSpaceParams;
  terminalDebtPct: number;
  terminalInterestToRevenuePct: number;
  terminalDiscretionarySpacePct: number;
  fiscalSpaceRating: FiscalSpaceRating;
  createdAt: string;
}

export interface FiscalSpaceResult {
  params: FiscalSpaceParams;
  trajectory: FiscalSpaceYearPoint[];
  terminalDebtPct: number;
  debtChange7YrPct: number;
  stressTerminalDebtPct: number;
  year0InterestPaymentPct: number;
  terminalInterestPaymentPct: number;
  year0OverallBalancePct: number;
  terminalOverallBalancePct: number;
  year0InterestToRevenuePct: number;
  terminalInterestToRevenuePct: number;
  year0DiscretionarySpacePct: number;
  terminalDiscretionarySpacePct: number;
  debtHeadroomVs60Pct: number;
  deficitHeadroomVs3Pct: number;
  effectiveRateGrowthGapPct: number;
  stabilizingPrimaryBalancePct: number;
  fiscalSpaceRating: FiscalSpaceRating;
  sustainabilityMatrix: FiscalSpaceMatrixRow[];
  diagnosisText: string;
  crowdingOutText: string;
}

export const STATUTORY_DEBT_CEILING_PCT = 60;
export const STATUTORY_DEFICIT_LIMIT_PCT = 3.0;
const STORAGE_FISCAL_SPACE_KEY = "ei_fiscal_space_scenarios_v1";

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

export const DEFAULT_FISCAL_SPACE_PARAMS: FiscalSpaceParams = {
  initialDebtPct: 39.5,
  primaryBalancePct: -0.5,
  effectiveYieldPct: 6.4,
  nominalGrowthPct: 7.6,
  stateRevenuePct: 12.6,
  mandatorySpendingPct: 8.2,
  fxDebtSharePct: 26,
  fxDepreciationPct: 1.5,
  yieldSensitivityBps: 4,
};

export const FISCAL_SPACE_PRESETS: FiscalSpacePreset[] = [
  {
    id: "apbn_prudent_2025",
    label: "APBN Pruden (Defisit Primer −0,5%)",
    description:
      "Utang awal 39,5% PDB, defisit primer terjaga, dan pertumbuhan nominal di atas bunga utang.",
    params: { ...DEFAULT_FISCAL_SPACE_PARAMS },
  },
  {
    id: "expansive_test_3pct",
    label: "Stimulus Ekspansif (Defisit Primer −2,0%)",
    description:
      "Menguji seberapa cepat pembayaran bunga mendorong defisit keseluruhan menembus batas −3% PDB.",
    params: {
      ...DEFAULT_FISCAL_SPACE_PARAMS,
      primaryBalancePct: -2.0,
      effectiveYieldPct: 6.9,
      nominalGrowthPct: 7.2,
    },
  },
  {
    id: "snowball_high_yield",
    label: "Lonjakan Yield & Efek Bola Salju (r > g)",
    description:
      "Yield SBN melonjak ke 8,4% saat pertumbuhan melambat, menggerus ruang belanja produktif.",
    params: {
      ...DEFAULT_FISCAL_SPACE_PARAMS,
      initialDebtPct: 45,
      primaryBalancePct: -1.4,
      effectiveYieldPct: 8.4,
      nominalGrowthPct: 6.2,
      yieldSensitivityBps: 8,
    },
  },
  {
    id: "revenue_consolidation",
    label: "Reformasi Penerimaan (+2,2% PDB)",
    description:
      "Kenaikan pendapatan negara ke 14,8% PDB memperluas ruang fiskal bebas dan menurunkan rasio bunga/penerimaan.",
    params: {
      ...DEFAULT_FISCAL_SPACE_PARAMS,
      primaryBalancePct: 0.2,
      stateRevenuePct: 14.8,
      effectiveYieldPct: 6.0,
      nominalGrowthPct: 8.0,
    },
  },
  {
    id: "fx_depreciation_shock",
    label: "Tekanan Kurs Valas (+6%/thn)",
    description:
      "Pelemahan kurs Rupiah yang persisten menaikkan nilai utang valas dan beban bunga efektif.",
    params: {
      ...DEFAULT_FISCAL_SPACE_PARAMS,
      fxDebtSharePct: 35,
      fxDepreciationPct: 6.0,
      effectiveYieldPct: 7.2,
      primaryBalancePct: -0.9,
    },
  },
];

export const FISCAL_SPACE_CASE_STUDIES: FiscalSpaceCaseStudy[] = [
  {
    id: "ri_baseline_apbn",
    shortLabel: "APBN RI: Utang Rendah vs Interest Burden",
    episode: "Indonesia (APBN) — Rasio Utang 39,5% PDB & Beban Bunga terhadap Penerimaan",
    categoryTag: "Indonesia (APBN)",
    period: "2025–2032",
    contextSummary:
      "Meskipun rasio utang terhadap PDB Indonesia (~39,5%) jauh di bawah batas UU 60%, rasio pendapatan negara yang moderat (~12,6% PDB) membuat porsi pembayaran bunga terhadap penerimaan berkisar ~18–20%.",
    fiscalLesson:
      "Ruang fiskal Indonesia lebih dibatasi oleh sempitnya penerimaan pajak (*interest-to-revenue*) dan batas defisit 3% daripada pagu utang 60%.",
    params: { ...DEFAULT_FISCAL_SPACE_PARAMS },
  },
  {
    id: "ri_covid_consolidation",
    shortLabel: "APBN PEN & Konsolidasi Cepat (2020–24)",
    episode: "Indonesia (APBN) — Pelebaran Defisit Primer & Kembali ke Disiplin <3%",
    categoryTag: "Indonesia (APBN)",
    period: "2020–2024",
    contextSummary:
      "Pelebaran defisit primer saat pandemi untuk belanja kesehatan dan perlindungan sosial menaikkan utang dari ~30% ke ~40% PDB sebelum ditahan kembali melalui konsolidasi primer.",
    fiscalLesson:
      "Defisit primer sementara dapat ditoleransi ketika biaya bunga lebih rendah dari pertumbuhan pemulihan, asalkan jadwal konsolidasi kredibel menjaga premi risiko SBN.",
    params: {
      initialDebtPct: 40.5,
      primaryBalancePct: -0.8,
      effectiveYieldPct: 6.6,
      nominalGrowthPct: 7.8,
      stateRevenuePct: 12.8,
      mandatorySpendingPct: 8.5,
      fxDebtSharePct: 28,
      fxDepreciationPct: 2.0,
      yieldSensitivityBps: 5,
    },
  },
  {
    id: "ostry_fiscal_limit",
    shortLabel: "Batas Fiskal Ostry–Ghosh (Premi Risiko)",
    episode: "Teori Klasik — Kelelahan Fiskal & Premi Risiko Endogen (Ostry et al.)",
    categoryTag: "Ilustrasi Teori Klasik",
    period: "2010 / Klasik",
    contextSummary:
      "Ketika rasio utang mendekati kapasitas pembayaran primer maksimum negara, investor meminta imbal hasil yang meningkat secara non-linear sehingga mempersempit ruang fiskal secara mendadak.",
    fiscalLesson:
      "Ruang fiskal adalah jarak antara utang saat ini dan *fiscal limit* tempat dinamika bunga memicu efek bola salju tak terkendali.",
    params: {
      initialDebtPct: 68,
      primaryBalancePct: -2.2,
      effectiveYieldPct: 7.5,
      nominalGrowthPct: 5.5,
      stateRevenuePct: 18.0,
      mandatorySpendingPct: 12.0,
      fxDebtSharePct: 30,
      fxDepreciationPct: 3.5,
      yieldSensitivityBps: 10,
    },
  },
  {
    id: "blanchard_r_lt_g",
    shortLabel: "Blanchard (2019): Ruang Aman Saat r < g",
    episode: "Teori Klasik — Biaya Utang di Bawah Pertumbuhan (r < g)",
    categoryTag: "Ilustrasi Teori Klasik",
    period: "2019 / Klasik",
    contextSummary:
      "Ketika suku bunga efektif utang publik terus berada di bawah laju pertumbuhan PDB nominal (g > r), rasio utang dapat menurun perlahan bahkan dengan defisit primer ringan.",
    fiscalLesson:
      "Kondisi g > r memperluas ruang fiskal untuk investasi produktif, namun tetap rapuh bila suku bunga global melonjak berbalik melampaui g.",
    params: {
      initialDebtPct: 52,
      primaryBalancePct: -0.6,
      effectiveYieldPct: 4.5,
      nominalGrowthPct: 7.2,
      stateRevenuePct: 22.0,
      mandatorySpendingPct: 13.5,
      fxDebtSharePct: 10,
      fxDepreciationPct: 0.5,
      yieldSensitivityBps: 2,
    },
  },
];

function sanitizeParams(input: FiscalSpaceParams): FiscalSpaceParams {
  return {
    initialDebtPct: clamp(input.initialDebtPct, 15, 120),
    primaryBalancePct: clamp(input.primaryBalancePct, -6.0, 4.0),
    effectiveYieldPct: clamp(input.effectiveYieldPct, 3.0, 10.5),
    nominalGrowthPct: clamp(input.nominalGrowthPct, 2.0, 12.0),
    stateRevenuePct: clamp(input.stateRevenuePct, 9.0, 35.0),
    mandatorySpendingPct: clamp(input.mandatorySpendingPct, 5.0, 22.0),
    fxDebtSharePct: clamp(input.fxDebtSharePct, 0, 60),
    fxDepreciationPct: clamp(input.fxDepreciationPct, -5.0, 15.0),
    yieldSensitivityBps: clamp(input.yieldSensitivityBps, 0, 15),
  };
}

function projectTerminalDebt(
  p: FiscalSpaceParams,
  primaryOverride?: number,
  growthOverride?: number
): number {
  const pb = primaryOverride ?? p.primaryBalancePct;
  const g = (growthOverride ?? p.nominalGrowthPct) / 100;
  let d = p.initialDebtPct;
  for (let t = 0; t < 7; t += 1) {
    const riskPrem =
      Math.max(0, d - 45) * (p.yieldSensitivityBps / 100);
    const r = (p.effectiveYieldPct + riskPrem) / 100;
    const fxReval =
      (p.fxDebtSharePct / 100) * (p.fxDepreciationPct / 100) * d;
    d = clamp(
      ((1 + r) / Math.max(0.5, 1 + g)) * d - pb + fxReval,
      0,
      260
    );
  }
  return round2(d);
}

export function runFiscalSpaceSimulation(
  input: FiscalSpaceParams,
  startYear = 2025
): FiscalSpaceResult {
  const p = sanitizeParams(input);
  const gBase = p.nominalGrowthPct / 100;
  const gStress = Math.max(0.005, (p.nominalGrowthPct - 1.5) / 100);

  const trajectory: FiscalSpaceYearPoint[] = [];
  let d = p.initialDebtPct;
  let dStress = p.initialDebtPct;

  for (let t = 0; t <= 7; t += 1) {
    const riskPrem = Math.max(0, d - 45) * (p.yieldSensitivityBps / 100);
    const effYield = p.effectiveYieldPct + riskPrem;
    const r = effYield / 100;

    const interestPaymentPct = (r * d) / Math.max(0.5, 1 + gBase);
    const overallBalancePct = p.primaryBalancePct - interestPaymentPct;
    const interestToRevenuePct =
      (interestPaymentPct / Math.max(1, p.stateRevenuePct)) * 100;
    const discretionarySpacePct =
      p.stateRevenuePct - p.mandatorySpendingPct - interestPaymentPct;
    const fxRevalPct =
      (p.fxDebtSharePct / 100) * (p.fxDepreciationPct / 100) * d;

    trajectory.push({
      year: startYear + t,
      label: `${startYear + t}`,
      debtToGdpPct: round2(d),
      stressDebtToGdpPct: round2(dStress),
      effectiveYieldPct: round2(effYield),
      interestPaymentPct: round2(interestPaymentPct),
      primaryBalancePct: round2(p.primaryBalancePct),
      overallBalancePct: round2(overallBalancePct),
      interestToRevenuePct: round1(interestToRevenuePct),
      discretionarySpacePct: round2(discretionarySpacePct),
      fxValuationImpactPct: round2(fxRevalPct),
      breachesDeficitLimit: overallBalancePct < -STATUTORY_DEFICIT_LIMIT_PCT,
    });

    // Advance state to t+1
    d = clamp(
      ((1 + r) / Math.max(0.5, 1 + gBase)) * d -
        p.primaryBalancePct +
        fxRevalPct,
      0,
      260
    );

    const stressPrem =
      Math.max(0, dStress - 45) * (p.yieldSensitivityBps / 100);
    const rStress = (p.effectiveYieldPct + 1.5 + stressPrem) / 100;
    const fxRevalStress =
      (p.fxDebtSharePct / 100) *
      ((p.fxDepreciationPct + 2.5) / 100) *
      dStress;
    dStress = clamp(
      ((1 + rStress) / Math.max(0.5, 1 + gStress)) * dStress -
        p.primaryBalancePct +
        fxRevalStress,
      0,
      280
    );
  }

  const first = trajectory[0];
  const last = trajectory[trajectory.length - 1];

  const debtHeadroomVs60Pct = round2(
    STATUTORY_DEBT_CEILING_PCT - last.debtToGdpPct
  );
  const deficitHeadroomVs3Pct = round2(
    STATUTORY_DEFICIT_LIMIT_PCT + last.overallBalancePct
  );

  // Effective r - g gap at initial debt including FX depreciation drag
  const fxDragRatePct =
    (p.fxDebtSharePct / 100) * p.fxDepreciationPct;
  const effectiveRateGrowthGapPct = round2(
    p.effectiveYieldPct + fxDragRatePct - p.nominalGrowthPct
  );

  // Exact primary balance pb* needed at t=0 so d_1 == d_0
  const r0 = first.effectiveYieldPct / 100;
  const stabilizingPrimaryBalancePct = round2(
    ((r0 - gBase) / Math.max(0.5, 1 + gBase)) * p.initialDebtPct +
      first.fxValuationImpactPct
  );

  let fiscalSpaceRating: FiscalSpaceRating = "Luas (Sustainable)";
  if (
    last.debtToGdpPct >= STATUTORY_DEBT_CEILING_PCT ||
    last.overallBalancePct < -STATUTORY_DEFICIT_LIMIT_PCT ||
    last.interestToRevenuePct >= 25 ||
    last.discretionarySpacePct <= 0.5
  ) {
    fiscalSpaceRating = "Terbatas / Tertekan";
  } else if (
    last.debtToGdpPct > p.initialDebtPct + 3 ||
    last.interestToRevenuePct >= 18 ||
    last.discretionarySpacePct <= 2.0
  ) {
    fiscalSpaceRating = "Menyempit (Waspada)";
  }

  // 5x5 Sustainability Matrix (Primary Balance vs Nominal Growth)
  const pbCols = [-3.0, -1.5, -0.5, 0.5, 1.5];
  const gRows = [4.5, 6.0, 7.6, 9.0, 10.5];
  const sustainabilityMatrix: FiscalSpaceMatrixRow[] = pbCols.map((pbVal) => ({
    primaryBalancePct: pbVal,
    cells: gRows.map((gVal) => {
      const termDebt = projectTerminalDebt(p, pbVal, gVal);
      return {
        nominalGrowthPct: gVal,
        terminalDebtPct: termDebt,
        isSustainable:
          termDebt < STATUTORY_DEBT_CEILING_PCT &&
          termDebt <= p.initialDebtPct + 4,
      };
    }),
  }));

  const diagnosisText = `Dengan keseimbangan primer ${p.primaryBalancePct >= 0 ? "+" : ""}${p.primaryBalancePct.toFixed(2)}% PDB dan beban bunga awal ${first.interestPaymentPct}% PDB, defisit fiskal keseluruhan awal berada di ${first.overallBalancePct}% PDB (${first.breachesDeficitLimit ? "melampaui batas −3% PDB" : "aman di bawah batas −3% PDB"}). Hingga ${last.label}, rasio utang bergerak menuju ${last.debtToGdpPct}% PDB (vs skenario stres ${last.stressDebtToGdpPct}% PDB).`;

  const crowdingOutText = `Pembayaran bunga utang menyerap ${first.interestToRevenuePct}% pendapatan negara di awal dan menjadi ${last.interestToRevenuePct}% pada ${last.label}, menyisakan ruang fiskal diskresioner sebesar ${last.discretionarySpacePct}% PDB setelah belanja mengikat (${p.mandatorySpendingPct}% PDB). Untuk menstabilkan utang di ${p.initialDebtPct}% PDB, dibutuhkan keseimbangan primer minimal ${stabilizingPrimaryBalancePct >= 0 ? "+" : ""}${stabilizingPrimaryBalancePct}% PDB.`;

  return {
    params: p,
    trajectory,
    terminalDebtPct: last.debtToGdpPct,
    debtChange7YrPct: round2(last.debtToGdpPct - p.initialDebtPct),
    stressTerminalDebtPct: last.stressDebtToGdpPct,
    year0InterestPaymentPct: first.interestPaymentPct,
    terminalInterestPaymentPct: last.interestPaymentPct,
    year0OverallBalancePct: first.overallBalancePct,
    terminalOverallBalancePct: last.overallBalancePct,
    year0InterestToRevenuePct: first.interestToRevenuePct,
    terminalInterestToRevenuePct: last.interestToRevenuePct,
    year0DiscretionarySpacePct: first.discretionarySpacePct,
    terminalDiscretionarySpacePct: last.discretionarySpacePct,
    debtHeadroomVs60Pct,
    deficitHeadroomVs3Pct,
    effectiveRateGrowthGapPct,
    stabilizingPrimaryBalancePct,
    fiscalSpaceRating,
    sustainabilityMatrix,
    diagnosisText,
    crowdingOutText,
  };
}

export function buildPrimaryBalanceSweep(
  baseParams: FiscalSpaceParams
): FiscalSpaceSweepPoint[] {
  const levels = [-4.0, -2.5, -1.5, -0.5, 0.5, 1.5];
  return levels.map((pb) => {
    const sim = runFiscalSpaceSimulation({
      ...baseParams,
      primaryBalancePct: pb,
    });
    return {
      paramValuePct: pb,
      terminalDebtPct: sim.terminalDebtPct,
      terminalInterestToRevPct: sim.terminalInterestToRevenuePct,
      terminalDiscretionarySpacePct: sim.terminalDiscretionarySpacePct,
      terminalOverallBalancePct: sim.terminalOverallBalancePct,
    };
  });
}

export function buildYieldShockSweep(
  baseParams: FiscalSpaceParams
): FiscalSpaceSweepPoint[] {
  const levels = [4.0, 5.2, 6.4, 7.6, 8.8, 10.0];
  return levels.map((y) => {
    const sim = runFiscalSpaceSimulation({
      ...baseParams,
      effectiveYieldPct: y,
    });
    return {
      paramValuePct: y,
      terminalDebtPct: sim.terminalDebtPct,
      terminalInterestToRevPct: sim.terminalInterestToRevenuePct,
      terminalDiscretionarySpacePct: sim.terminalDiscretionarySpacePct,
      terminalOverallBalancePct: sim.terminalOverallBalancePct,
    };
  });
}

export function loadSavedFiscalSpaceScenarios(): SavedFiscalSpaceScenario[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_FISCAL_SPACE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveFiscalSpaceScenario(
  name: string,
  activeCase: FiscalSpaceCaseStudy,
  params: FiscalSpaceParams,
  result: FiscalSpaceResult
): SavedFiscalSpaceScenario[] {
  const existing = loadSavedFiscalSpaceScenarios();
  const nextItem: SavedFiscalSpaceScenario = {
    id: `fspace_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name,
    caseId: activeCase.id,
    caseLabel: activeCase.shortLabel,
    params: { ...params },
    terminalDebtPct: result.terminalDebtPct,
    terminalInterestToRevenuePct: result.terminalInterestToRevenuePct,
    terminalDiscretionarySpacePct: result.terminalDiscretionarySpacePct,
    fiscalSpaceRating: result.fiscalSpaceRating,
    createdAt: new Date().toISOString(),
  };
  const updated = [nextItem, ...existing].slice(0, 6);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(
        STORAGE_FISCAL_SPACE_KEY,
        JSON.stringify(updated)
      );
    } catch {
      // ignore storage errors
    }
  }
  return updated;
}

export function deleteFiscalSpaceScenario(
  id: string
): SavedFiscalSpaceScenario[] {
  const next = loadSavedFiscalSpaceScenarios().filter((s) => s.id !== id);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(
        STORAGE_FISCAL_SPACE_KEY,
        JSON.stringify(next)
      );
    } catch {
      // ignore storage errors
    }
  }
  return next;
}

export function clearFiscalSpaceScenarios(): SavedFiscalSpaceScenario[] {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(STORAGE_FISCAL_SPACE_KEY);
    } catch {
      // ignore storage errors
    }
  }
  return [];
}
