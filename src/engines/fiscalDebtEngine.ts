export type FiscalInstrument = "belanja" | "pajak" | "berimbang";

export interface MultiplierParams {
  instrument: FiscalInstrument;
  /** Fiscal impulse in trillion IDR (positive value) */
  stimulusTrillion: number;
  /** Marginal Propensity to Consume (0.20..0.92) */
  mpc: number;
  /** Effective marginal income tax rate t (0.0..0.40) */
  taxRate: number;
  /** Marginal propensity to import m (0.0..0.45) */
  importPropensity: number;
  /** Crowding-out dampening share due to higher interest rates (0.0..0.60) */
  crowdingOutShare: number;
}

export interface MultiplierRound {
  round: number;
  label: string;
  marginalImpact: number;
  cumulativeImpact: number;
}

export interface MultiplierOutcome {
  instrument: FiscalInstrument;
  /** Net domestic re-spending ratio rho = max(0, mpc*(1-t) - m) */
  retentionRate: number;
  rawSpendingMultiplier: number;
  rawTaxMultiplier: number;
  rawBalancedMultiplier: number;
  activeRawMultiplier: number;
  netMultiplier: number;
  totalGdpImpact: number;
  residualAfterRound8: number;
  rounds: MultiplierRound[];
  narrativeId: string;
}

export interface DebtParams {
  /** Initial debt-to-GDP ratio d0 (%) */
  initialDebtPct: number;
  /** Primary balance pb (% of GDP; negative = primary deficit) */
  primaryBalancePct: number;
  /** Average nominal interest rate on public debt r (%) */
  interestRatePct: number;
  /** Nominal GDP growth rate g (%) */
  nominalGrowthPct: number;
}

export interface DebtYearPoint {
  year: number;
  debtPct: number;
  interestBillPct: number;
  annualChangePct: number;
}

export interface DebtOutcome {
  series: DebtYearPoint[];
  debt2040Pct: number;
  rateGrowthGapPct: number;
  stabilizingPrimaryBalancePct: number;
  isSnowball: boolean;
  isRising: boolean;
  breach60Year: number | null;
  narrativeId: string;
}

export interface FiscalPreset {
  id: string;
  label: string;
  shortLabel: string;
  contextBadge: string;
  descriptionId: string;
  multiplierParams: MultiplierParams;
  debtParams: DebtParams;
}

export interface GlobalDebtBenchmark {
  country: string;
  code: string;
  region: "ASEAN" | "Global";
  debtToGdpPct: number;
  fiscalBalancePct: number;
  noteId: string;
}

export interface SavedFiscalScenario {
  id: string;
  name: string;
  createdAt: string;
  debt2040Pct: number;
  breach60Year: number | null;
  rateGrowthGapPct: number;
  netMultiplier: number;
  multiplierParams: MultiplierParams;
  debtParams: DebtParams;
}

export const IDN_STATUTORY_DEBT_LIMIT = 60;
export const IDN_STATUTORY_DEFICIT_LIMIT = 3;

const STORAGE_FISCAL_SCENARIOS_KEY = "ei_fiscal_scenarios_v1";
const MAX_SAVED_SCENARIOS = 6;

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

/**
 * Open-economy Keynesian multiplier calculator with tax/import leakage and crowding-out dampening.
 * Balanced-budget identity: when taxRate=0, importPropensity=0, crowdingOut=0 => kBB = 1.0 exactly.
 */
export function computeMultiplierOutcome(raw: MultiplierParams): MultiplierOutcome {
  const mpc = clamp(raw.mpc, 0.1, 0.95);
  const t = clamp(raw.taxRate, 0, 0.5);
  const m = clamp(raw.importPropensity, 0, 0.5);
  const co = clamp(raw.crowdingOutShare, 0, 0.7);
  const stimulus = Math.max(1, raw.stimulusTrillion);

  const retentionRate = Math.max(0, Math.min(0.92, mpc * (1 - t) - m));
  const denom = Math.max(0.08, 1 - retentionRate);

  const rawSpendingMultiplier = 1 / denom;
  const rawTaxMultiplier = mpc / denom;
  const rawBalancedMultiplier = (1 - mpc) / denom;

  const activeRawMultiplier =
    raw.instrument === "belanja"
      ? rawSpendingMultiplier
      : raw.instrument === "pajak"
      ? rawTaxMultiplier
      : rawBalancedMultiplier;

  const netMultiplier = activeRawMultiplier * (1 - co);
  const totalGdpImpact = stimulus * netMultiplier;

  // Initial round-1 impulse entering domestic demand (adjusted by crowding out for intuitive consistency)
  const round1Base =
    raw.instrument === "belanja"
      ? stimulus * (1 - co)
      : raw.instrument === "pajak"
      ? stimulus * mpc * (1 - co)
      : stimulus * (1 - mpc) * (1 - co);

  const rounds: MultiplierRound[] = [];
  let cumulative = 0;
  for (let r = 1; r <= 8; r++) {
    const marginal = round1Base * Math.pow(retentionRate, r - 1);
    cumulative += marginal;
    rounds.push({
      round: r,
      label: `R${r}`,
      marginalImpact: round2(marginal),
      cumulativeImpact: round2(cumulative),
    });
  }

  const residualAfterRound8 = Math.max(0, totalGdpImpact - cumulative);

  const instLabel =
    raw.instrument === "belanja"
      ? "belanja pemerintah"
      : raw.instrument === "pajak"
      ? "pemangkasan pajak"
      : "anggaran berimbang (ΔG = ΔT)";

  const narrativeId = `Stimulus ${instLabel} sebesar Rp${stimulus.toFixed(0)} T dengan pengganda bersih ${netMultiplier.toFixed(2)}× diproyeksikan menambah PDB sekitar Rp${totalGdpImpact.toFixed(1)} T. ${
    co >= 0.25
      ? "Efek crowding out cukup besar sehingga sebagian stimulus terserap oleh kenaikan suku bunga swasta."
      : m >= 0.22
      ? "Bocoran impor yang tinggi membuat sebagian dorongan belanja bocor ke produk luar negeri."
      : "Sebagian besar tambahan pendapatan berputar kembali menjadi konsumsi domestik."
  }`;

  return {
    instrument: raw.instrument,
    retentionRate: round2(retentionRate),
    rawSpendingMultiplier: round2(rawSpendingMultiplier),
    rawTaxMultiplier: round2(rawTaxMultiplier),
    rawBalancedMultiplier: round2(rawBalancedMultiplier),
    activeRawMultiplier: round2(activeRawMultiplier),
    netMultiplier: round2(netMultiplier),
    totalGdpImpact: round2(totalGdpImpact),
    residualAfterRound8: round2(residualAfterRound8),
    rounds,
    narrativeId,
  };
}

/**
 * Exact discrete public debt-to-GDP dynamics:
 *   d_{t+1} = ((1 + r) / (1 + g)) * d_t - pb
 * Stabilizing primary balance: pb* = ((r - g) / (1 + g)) * d0.
 */
export function computeDebtTrajectory(
  raw: DebtParams,
  startYear = 2025,
  endYear = 2040
): DebtOutcome {
  const d0 = clamp(raw.initialDebtPct, 5, 280);
  const pb = clamp(raw.primaryBalancePct, -12, 12);
  const r = raw.interestRatePct / 100;
  const g = raw.nominalGrowthPct / 100;
  const factor = (1 + r) / Math.max(0.5, 1 + g);

  const series: DebtYearPoint[] = [];
  let d = d0;
  let breach60Year: number | null = d0 >= IDN_STATUTORY_DEBT_LIMIT ? startYear : null;

  for (let year = startYear; year <= endYear; year++) {
    const interestBillPct = (r * d) / Math.max(0.5, 1 + g);
    const nextD = Math.max(0, factor * d - pb);
    const annualChangePct = nextD - d;

    series.push({
      year,
      debtPct: round2(d),
      interestBillPct: round2(interestBillPct),
      annualChangePct: round2(annualChangePct),
    });

    if (breach60Year === null && d >= IDN_STATUTORY_DEBT_LIMIT) {
      breach60Year = year;
    }
    d = nextD;
  }

  const debt2040Pct = series[series.length - 1]?.debtPct ?? d0;
  const rateGrowthGapPct = round2(raw.interestRatePct - raw.nominalGrowthPct);
  const stabilizingPrimaryBalancePct = round2(((r - g) / Math.max(0.5, 1 + g)) * d0);
  const isSnowball = raw.interestRatePct > raw.nominalGrowthPct;
  const isRising = debt2040Pct > d0 + 0.5;

  let narrativeId: string;
  if (isSnowball && debt2040Pct >= IDN_STATUTORY_DEBT_LIMIT) {
    narrativeId = `Waspada efek bola salju (r > g, selisih +${rateGrowthGapPct.toFixed(1)} poin %)! Tanpa penyesuaian, rasio utang diproyeksikan mencapai ${debt2040Pct.toFixed(1)}% PDB pada 2040—melewati batas 60% UU Keuangan Negara. Dibutuhkan keseimbangan primer minimal +${stabilizingPrimaryBalancePct.toFixed(2)}% PDB agar utang stabil.`;
  } else if (isSnowball) {
    narrativeId = `Bunga utang melampaui pertumbuhan nominal (r − g = +${rateGrowthGapPct.toFixed(1)} poin %), sehingga disiplin keseimbangan primer sangat penting agar utang tidak membesar otomatis.`;
  } else if (isRising) {
    narrativeId = `Pertumbuhan ekonomi masih lebih tinggi dari bunga utang (g > r), tetapi defisit primer yang lebar (${pb.toFixed(1)}% PDB) tetap mendorong rasio utang naik menuju ${debt2040Pct.toFixed(1)}% PDB pada 2040.`;
  } else {
    narrativeId = `Posisi fiskal terkendali: kombinasi pertumbuhan nominal di atas bunga utang (r − g = ${rateGrowthGapPct.toFixed(1)} poin %) dan keseimbangan primer yang terjaga menjaga utang turun menuju ${debt2040Pct.toFixed(1)}% PDB pada 2040.`;
  }

  return {
    series,
    debt2040Pct: round2(debt2040Pct),
    rateGrowthGapPct,
    stabilizingPrimaryBalancePct,
    isSnowball,
    isRising,
    breach60Year,
    narrativeId,
  };
}

export const FISCAL_PRESETS: FiscalPreset[] = [
  {
    id: "apbn_disiplin_idn",
    label: "APBN Disiplin Indonesia (Baseline)",
    shortLabel: "APBN Disiplin",
    contextBadge: "Indonesia · Defisit < 3% PDB",
    descriptionId: "Mencerminkan rasio utang moderat ~39% PDB dengan pertumbuhan nominal sedikit di atas imbal hasil rata-rata SBN.",
    multiplierParams: {
      instrument: "belanja",
      stimulusTrillion: 100,
      mpc: 0.72,
      taxRate: 0.12,
      importPropensity: 0.18,
      crowdingOutShare: 0.12,
    },
    debtParams: {
      initialDebtPct: 39.2,
      primaryBalancePct: -0.6,
      interestRatePct: 6.4,
      nominalGrowthPct: 7.8,
    },
  },
  {
    id: "pandemic_stimulus_2020",
    label: "Stimulus Pandemi & PEN (2020)",
    shortLabel: "Stimulus 2020",
    contextBadge: "Counter-Cyclical · Krisis",
    descriptionId: "Ekspansi belanja kesehatan dan bansos besar-besaran saat konsumsi swasta melemah dan crowding out rendah.",
    multiplierParams: {
      instrument: "belanja",
      stimulusTrillion: 250,
      mpc: 0.82,
      taxRate: 0.10,
      importPropensity: 0.14,
      crowdingOutShare: 0.04,
    },
    debtParams: {
      initialDebtPct: 39.2,
      primaryBalancePct: -3.2,
      interestRatePct: 6.2,
      nominalGrowthPct: 5.2,
    },
  },
  {
    id: "infra_push",
    label: "Dorongan Infrastruktur & Padat Modal",
    shortLabel: "Infrastruktur",
    contextBadge: "Ekspansi · Risiko Impor",
    descriptionId: "Belanja proyek fisik besar mendorong pertumbuhan jangka menengah namun memiliki bocoran impor mesin lebih tinggi.",
    multiplierParams: {
      instrument: "belanja",
      stimulusTrillion: 160,
      mpc: 0.68,
      taxRate: 0.12,
      importPropensity: 0.28,
      crowdingOutShare: 0.18,
    },
    debtParams: {
      initialDebtPct: 39.2,
      primaryBalancePct: -1.4,
      interestRatePct: 6.8,
      nominalGrowthPct: 8.2,
    },
  },
  {
    id: "global_rate_shock",
    label: "Guncangan Bunga Global (r > g)",
    shortLabel: "Bunga Tinggi",
    contextBadge: "Peringatan · Snowball Effect",
    descriptionId: "Skenario saat suku bunga obligasi melonjak di atas pertumbuhan PDB nominal dan memicu tekanan beban bunga.",
    multiplierParams: {
      instrument: "pajak",
      stimulusTrillion: 120,
      mpc: 0.65,
      taxRate: 0.14,
      importPropensity: 0.22,
      crowdingOutShare: 0.35,
    },
    debtParams: {
      initialDebtPct: 42.0,
      primaryBalancePct: -2.4,
      interestRatePct: 8.6,
      nominalGrowthPct: 6.2,
    },
  },
  {
    id: "fiscal_consolidation",
    label: "Konsolidasi Fiskal & Surplus Primer",
    shortLabel: "Konsolidasi",
    contextBadge: "Disiplin · Penurunan Utang",
    descriptionId: "Memperkuat penerimaan pajak dan mengefisienkan subsidi untuk menciptakan keseimbangan primer positif.",
    multiplierParams: {
      instrument: "berimbang",
      stimulusTrillion: 80,
      mpc: 0.72,
      taxRate: 0.14,
      importPropensity: 0.18,
      crowdingOutShare: 0.10,
    },
    debtParams: {
      initialDebtPct: 39.2,
      primaryBalancePct: 0.8,
      interestRatePct: 6.1,
      nominalGrowthPct: 7.9,
    },
  },
];

export const GLOBAL_DEBT_BENCHMARKS: GlobalDebtBenchmark[] = [
  {
    country: "Indonesia",
    code: "IDN",
    region: "ASEAN",
    debtToGdpPct: 39.2,
    fiscalBalancePct: -2.3,
    noteId: "Terkendali jauh di bawah batas hukum 60% PDB UU Keuangan Negara.",
  },
  {
    country: "Vietnam",
    code: "VNM",
    region: "ASEAN",
    debtToGdpPct: 36.8,
    fiscalBalancePct: -2.6,
    noteId: "Utang publik rendah ditopang pertumbuhan PDB nominal yang tinggi.",
  },
  {
    country: "Thailand",
    code: "THA",
    region: "ASEAN",
    debtToGdpPct: 62.4,
    fiscalBalancePct: -3.5,
    noteId: "Meningkat pasca-pandemi seiring dukungan konsumsi dan penuaan penduduk.",
  },
  {
    country: "Malaysia",
    code: "MYS",
    region: "ASEAN",
    debtToGdpPct: 64.5,
    fiscalBalancePct: -4.2,
    noteId: "Fokus pada rasionalisasi subsidi energi dan penguatan basis pajak.",
  },
  {
    country: "Jerman",
    code: "DEU",
    region: "Global",
    debtToGdpPct: 62.8,
    fiscalBalancePct: -2.4,
    noteId: "Menerapkan aturan rem utang (debt brake) paling ketat di kawasan Eropa.",
  },
  {
    country: "Amerika Serikat",
    code: "USA",
    region: "Global",
    debtToGdpPct: 121.5,
    fiscalBalancePct: -6.2,
    noteId: "Rasio tinggi namun tertopang status dolar AS sebagai mata uang cadangan dunia.",
  },
  {
    country: "Italia",
    code: "ITA",
    region: "Global",
    debtToGdpPct: 137.3,
    fiscalBalancePct: -3.8,
    noteId: "Sangat sensitif terhadap selisih bunga obligasi vs pertumbuhan nominal rendah.",
  },
  {
    country: "Jepang",
    code: "JPN",
    region: "Global",
    debtToGdpPct: 249.7,
    fiscalBalancePct: -3.2,
    noteId: "Utang tertinggi di negara maju namun mayoritas dipegang investor domestik.",
  },
];

export function loadSavedFiscalScenarios(): SavedFiscalScenario[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_FISCAL_SCENARIOS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.slice(0, MAX_SAVED_SCENARIOS) : [];
  } catch {
    return [];
  }
}

export function saveFiscalScenario(
  name: string,
  multiplierParams: MultiplierParams,
  debtParams: DebtParams,
  multiplierOutcome: MultiplierOutcome,
  debtOutcome: DebtOutcome
): SavedFiscalScenario[] {
  const existing = loadSavedFiscalScenarios();
  const cleanName = name.trim() || `APBN ${existing.length + 1}`;
  const entry: SavedFiscalScenario = {
    id: `fs_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: cleanName.slice(0, 48),
    createdAt: new Date().toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }),
    debt2040Pct: debtOutcome.debt2040Pct,
    breach60Year: debtOutcome.breach60Year,
    rateGrowthGapPct: debtOutcome.rateGrowthGapPct,
    netMultiplier: multiplierOutcome.netMultiplier,
    multiplierParams: { ...multiplierParams },
    debtParams: { ...debtParams },
  };
  const next = [entry, ...existing].slice(0, MAX_SAVED_SCENARIOS);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_FISCAL_SCENARIOS_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  }
  return next;
}

export function deleteFiscalScenario(id: string): SavedFiscalScenario[] {
  const next = loadSavedFiscalScenarios().filter((s) => s.id !== id);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_FISCAL_SCENARIOS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }
  return next;
}

export function clearFiscalScenarios(): SavedFiscalScenario[] {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(STORAGE_FISCAL_SCENARIOS_KEY);
    } catch {
      // ignore
    }
  }
  return [];
}
