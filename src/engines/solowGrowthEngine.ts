export interface SolowParams {
  /** Savings / investment rate s (0.05..0.55) */
  savingsRate: number;
  /** Labor force / demographic growth rate n (0.0..0.04) */
  laborGrowth: number;
  /** Labor-augmenting TFP / technology growth rate g (0.002..0.06) */
  tfpGrowth: number;
  /** Capital depreciation rate delta (0.02..0.12) */
  depreciation: number;
  /** Capital income share alpha (0.25..0.50) */
  capitalShare: number;
  /** Initial capital per effective worker k0 as ratio of baseline steady state */
  initialCapitalPerEff: number;
  /** Starting Indonesia GDP per capita (illustrative constant PPP USD, 2025) */
  initialGdpPerCapitaPpp: number;
}

export interface SolowSteadyState {
  breakEvenSlope: number;
  kStar: number;
  yStar: number;
  iStar: number;
  cStar: number;
  kGold: number;
  yGold: number;
  cGold: number;
  sGold: number;
  isOverSaving: boolean;
  /** Exact capital/labor/TFP contributions (% per year) at current k0 (initial transition) */
  growthAccountingInitial: {
    capitalContribPct: number;
    laborContribPct: number;
    tfpContribPct: number;
    totalGdpGrowthPct: number;
    perCapitaGrowthPct: number;
  };
  /** Long-run steady-state growth rates (% per year) */
  steadyStateTotalGrowthPct: number;
  steadyStatePerCapitaGrowthPct: number;
  /** Half-life of convergence toward steady-state (years) */
  convergenceHalfLifeYears: number;
  narrativeId: string;
}

export interface SolowTransitionPoint {
  year: number;
  capitalPerEff: number;
  outputPerEff: number;
  consumptionPerEff: number;
  gdpPerCapitaPpp: number;
  perCapitaGrowthPct: number;
}

export interface SolowPreset {
  id: string;
  label: string;
  shortLabel: string;
  contextBadge: string;
  descriptionId: string;
  params: SolowParams;
}

export interface CountryIncomeTrajectory {
  code: string;
  name: string;
  shortName: string;
  status: "lolos" | "transisi" | "acuan";
  color: string;
  noteId: string;
  /** [year, illustrative constant PPP USD GDP per capita] */
  points: Array<[number, number]>;
}

export interface SavedSolowScenario {
  id: string;
  name: string;
  createdAt: string;
  gdp2045Ppp: number;
  exitYear: number | null;
  steadyStateC: number;
  tfpGrowthPct: number;
  savingsRatePct: number;
  params: SolowParams;
}

/** Illustrative constant PPP USD income thresholds for visual Middle-Income Trap analysis */
export const INCOME_THRESHOLDS_PPP = {
  lowerMiddle: 4800,
  upperMiddle: 14500,
  highIncome: 34000,
};

export const BASE_YEAR = 2025;
export const TARGET_YEAR = 2045;

const STORAGE_SOLOW_SCENARIOS_KEY = "ei_solow_scenarios_v1";
const MAX_SAVED_SCENARIOS = 6;

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

/**
 * Computes analytical Solow-Swan steady state in effective labor units (Y = K^alpha * (A*L)^(1-alpha)),
 * Golden Rule benchmark (s_gold = alpha), convergence speed, and exact growth-accounting decomposition.
 */
export function computeSolowSteadyState(raw: SolowParams): SolowSteadyState {
  const s = clamp(raw.savingsRate, 0.05, 0.65);
  const n = clamp(raw.laborGrowth, -0.01, 0.06);
  const g = clamp(raw.tfpGrowth, 0.001, 0.08);
  const delta = clamp(raw.depreciation, 0.01, 0.2);
  const alpha = clamp(raw.capitalShare, 0.15, 0.65);
  const k0 = Math.max(0.5, raw.initialCapitalPerEff);

  const breakEvenSlope = Math.max(0.01, n + g + delta);
  const exponent = 1 / (1 - alpha);

  const kStar = Math.pow(s / breakEvenSlope, exponent);
  const yStar = Math.pow(kStar, alpha);
  const iStar = s * yStar;
  const cStar = (1 - s) * yStar;

  const sGold = alpha;
  const kGold = Math.pow(sGold / breakEvenSlope, exponent);
  const yGold = Math.pow(kGold, alpha);
  const cGold = yGold - breakEvenSlope * kGold;

  const isOverSaving = s > alpha + 0.002;

  // Initial period growth accounting: Y = K^alpha * (A*L)^(1-alpha)
  // g_K = (s * Y / K) - delta = (s * y0 / k0) - delta
  const y0 = Math.pow(k0, alpha);
  const gK = (s * y0) / k0 - delta;
  const capitalContrib = alpha * gK;
  const laborContrib = (1 - alpha) * n;
  const tfpContrib = (1 - alpha) * g;
  const totalGdpGrowth = capitalContrib + laborContrib + tfpContrib;
  const perCapitaGrowth = totalGdpGrowth - n;

  // Local convergence rate lambda = (1 - alpha) * (n + g + delta)
  const lambda = (1 - alpha) * breakEvenSlope;
  const convergenceHalfLifeYears = Math.log(2) / Math.max(0.005, lambda);

  let narrativeId: string;
  if (isOverSaving) {
    narrativeId = `Tingkat tabungan (${Math.round(s * 100)}%) melampaui Aturan Emas (${Math.round(alpha * 100)}%), artinya negara menabung terlalu banyak hanya untuk mengganti penyusutan modal sehingga konsumsi per pekerja justru turun. Mengalihkan sebagian sumber daya ke inovasi TFP dan pendidikan memberi hasil jangka panjang lebih sehat.`;
  } else if (g >= 0.032) {
    narrativeId = `Dorongan produktivitas TFP (${(g * 100).toFixed(1)}%/tahun) mengangkat pertumbuhan per kapita jangka panjang secara permanen—bukan sekadar lonjakan sementara. Inilah kunci utama untuk keluar dari jebakan kelas menengah.`;
  } else if (s >= 0.3 && g < 0.02) {
    narrativeId = `Akumulasi modal lewat tabungan tinggi (${Math.round(s * 100)}%) mendorong output dengan cepat sekarang, tetapi laju tumbuh akan melambat saat mendekati titik steady-state (k* = ${kStar.toFixed(1)}) akibat hasil marjinal modal yang menurun.`;
  } else {
    narrativeId = `Pada kondisi ini, ekonomi mendekati titik steady-state k* = ${kStar.toFixed(1)} dengan konsumsi ${cStar.toFixed(2)} per pekerja efektif. Kenaikan tabungan menaikkan level pendapatan, sementara kenaikan TFP mendorong laju pertumbuhan permanen.`;
  }

  return {
    breakEvenSlope: round2(breakEvenSlope * 100) / 100,
    kStar: round2(kStar),
    yStar: round2(yStar),
    iStar: round2(iStar),
    cStar: round2(cStar),
    kGold: round2(kGold),
    yGold: round2(yGold),
    cGold: round2(cGold),
    sGold: round2(sGold),
    isOverSaving,
    growthAccountingInitial: {
      capitalContribPct: round2(capitalContrib * 100),
      laborContribPct: round2(laborContrib * 100),
      tfpContribPct: round2(tfpContrib * 100),
      totalGdpGrowthPct: round2(totalGdpGrowth * 100),
      perCapitaGrowthPct: round2(perCapitaGrowth * 100),
    },
    steadyStateTotalGrowthPct: round2((n + g) * 100),
    steadyStatePerCapitaGrowthPct: round2(g * 100),
    convergenceHalfLifeYears: round2(convergenceHalfLifeYears),
    narrativeId,
  };
}

/**
 * Generates discrete annual Solow transition path from 2025 to 2045 (or custom horizon).
 * Uses discrete capital accumulation: k_{t+1} = (k_t + s*y_t - delta*k_t) / ((1+n)*(1+g)).
 */
export function simulateSolowTransition(
  raw: SolowParams,
  startYear = BASE_YEAR,
  endYear = TARGET_YEAR
): { series: SolowTransitionPoint[]; exitYear: number | null } {
  const s = clamp(raw.savingsRate, 0.05, 0.65);
  const n = clamp(raw.laborGrowth, -0.01, 0.06);
  const g = clamp(raw.tfpGrowth, 0.001, 0.08);
  const delta = clamp(raw.depreciation, 0.01, 0.2);
  const alpha = clamp(raw.capitalShare, 0.15, 0.65);

  let k = Math.max(0.5, raw.initialCapitalPerEff);
  let A = 1.0;
  const baseOutputPerCapita = Math.pow(k, alpha) * A;
  const scaleFactor = raw.initialGdpPerCapitaPpp / Math.max(0.01, baseOutputPerCapita);

  const series: SolowTransitionPoint[] = [];
  let prevGdp = raw.initialGdpPerCapitaPpp;
  let exitYear: number | null = null;

  for (let year = startYear; year <= endYear; year++) {
    const yEff = Math.pow(k, alpha);
    const cEff = (1 - s) * yEff;
    const gdpPerCapitaPpp = yEff * A * scaleFactor;
    const perCapitaGrowthPct =
      year === startYear
        ? (g + (alpha * ((s * yEff) / k - delta - n - g))) * 100
        : ((gdpPerCapitaPpp - prevGdp) / Math.max(1, prevGdp)) * 100;

    if (exitYear === null && gdpPerCapitaPpp >= INCOME_THRESHOLDS_PPP.highIncome) {
      exitYear = year;
    }

    series.push({
      year,
      capitalPerEff: round2(k),
      outputPerEff: round2(yEff),
      consumptionPerEff: round2(cEff),
      gdpPerCapitaPpp: Math.round(gdpPerCapitaPpp),
      perCapitaGrowthPct: round2(perCapitaGrowthPct),
    });

    prevGdp = gdpPerCapitaPpp;
    const nextK = (k + s * yEff - delta * k) / ((1 + n) * (1 + g));
    k = Math.max(0.5, nextK);
    A = A * (1 + g);
  }

  return { series, exitYear };
}

export function buildSolowCurves(raw: SolowParams): {
  kValues: number[];
  outputCurve: Array<[number, number]>;
  investmentCurve: Array<[number, number]>;
  depreciationCurve: Array<[number, number]>;
  maxK: number;
  maxY: number;
} {
  const ss = computeSolowSteadyState(raw);
  const maxK = Math.max(20, Math.ceil(Math.max(ss.kStar, ss.kGold, raw.initialCapitalPerEff) * 1.38));
  const steps = 60;
  const kValues: number[] = [];
  const outputCurve: Array<[number, number]> = [];
  const investmentCurve: Array<[number, number]> = [];
  const depreciationCurve: Array<[number, number]> = [];

  for (let i = 0; i <= steps; i++) {
    const k = (maxK * i) / steps;
    const y = Math.pow(k, raw.capitalShare);
    const inv = raw.savingsRate * y;
    const dep = (raw.laborGrowth + raw.tfpGrowth + raw.depreciation) * k;
    kValues.push(round2(k));
    outputCurve.push([round2(k), round2(y)]);
    investmentCurve.push([round2(k), round2(inv)]);
    depreciationCurve.push([round2(k), round2(dep)]);
  }

  const maxY = round2(Math.max(Math.pow(maxK, raw.capitalShare), (raw.laborGrowth + raw.tfpGrowth + raw.depreciation) * maxK) * 1.08);
  return { kValues, outputCurve, investmentCurve, depreciationCurve, maxK, maxY };
}

export const SOLOW_PRESETS: SolowPreset[] = [
  {
    id: "idn_baseline",
    label: "Dasar Indonesia (Tren ~5%)",
    shortLabel: "Dasar RI",
    contextBadge: "Baseline · Transisi Menengah",
    descriptionId: "Mencerminkan tabungan domestik kuat namun pertumbuhan produktivitas TFP masih moderat.",
    params: {
      savingsRate: 0.30,
      laborGrowth: 0.011,
      tfpGrowth: 0.018,
      depreciation: 0.055,
      capitalShare: 0.38,
      initialCapitalPerEff: 4.2,
      initialGdpPerCapitaPpp: 16200,
    },
  },
  {
    id: "idn_emas_tfp",
    label: "Indonesia Emas (Reformasi TFP & SDM)",
    shortLabel: "Reformasi TFP",
    contextBadge: "Lolos Jebakan · Inovasi & Pendidikan",
    descriptionId: "Kombinasi riset, pendidikan vokasi, digitalisasi, dan kelembagaan efisien mendorong TFP di atas 3,5%/tahun.",
    params: {
      savingsRate: 0.34,
      laborGrowth: 0.010,
      tfpGrowth: 0.036,
      depreciation: 0.050,
      capitalShare: 0.36,
      initialCapitalPerEff: 4.2,
      initialGdpPerCapitaPpp: 16200,
    },
  },
  {
    id: "capital_push_oversave",
    label: "Dorongan Modal Berat (Risiko Over-Saving)",
    shortLabel: "Over-Saving",
    contextBadge: "Akumulasi Modal · Diminishing Returns",
    descriptionId: "Memaksa tabungan/investasi fisik sangat tinggi tanpa didukung TFP membuat konsumsi per pekerja tertekan.",
    params: {
      savingsRate: 0.48,
      laborGrowth: 0.010,
      tfpGrowth: 0.011,
      depreciation: 0.065,
      capitalShare: 0.38,
      initialCapitalPerEff: 4.2,
      initialGdpPerCapitaPpp: 16200,
    },
  },
  {
    id: "aging_demographic",
    label: "Penuaan Penduduk (Aging Risk)",
    shortLabel: "Aging Population",
    contextBadge: "Demografi · Laju Kerja Melambat",
    descriptionId: "Menunjukkan tantangan saat bonus demografi berakhir dan angkatan kerja menyusut tanpa lonjakan produktivitas.",
    params: {
      savingsRate: 0.25,
      laborGrowth: -0.002,
      tfpGrowth: 0.012,
      depreciation: 0.06,
      capitalShare: 0.36,
      initialCapitalPerEff: 4.2,
      initialGdpPerCapitaPpp: 16200,
    },
  },
  {
    id: "korea_miracle",
    label: "Tolok Ukur Korea Selatan (1965–1995)",
    shortLabel: "Gaya Korea",
    contextBadge: "Studi Lolos · Ekspor & R&D",
    descriptionId: "Simulasi lonjakan tabungan tinggi sekaligus adopsi teknologi cepat yang membawa Korea ke negara maju.",
    params: {
      savingsRate: 0.36,
      laborGrowth: 0.016,
      tfpGrowth: 0.044,
      depreciation: 0.052,
      capitalShare: 0.36,
      initialCapitalPerEff: 3.8,
      initialGdpPerCapitaPpp: 16200,
    },
  },
];

/** Calibrated historical & illustrative trajectories in constant PPP USD (for educational comparison) */
export const COUNTRY_INCOME_TRAJECTORIES: CountryIncomeTrajectory[] = [
  {
    code: "kor",
    name: "Korea Selatan",
    shortName: "Korea Sel.",
    status: "lolos",
    color: "#006BA2",
    noteId: "Berhasil keluar dari kelas menengah lewat investasi pendidikan, riset industri, dan ekspor bernilai tambah tinggi.",
    points: [
      [1960, 2100],
      [1970, 4600],
      [1980, 9200],
      [1990, 19800],
      [2000, 29400],
      [2010, 39200],
      [2020, 44800],
      [2025, 49600],
    ],
  },
  {
    code: "jpn",
    name: "Jepang",
    shortName: "Jepang",
    status: "lolos",
    color: "#3EBCD2",
    noteId: "Pertumbuhan pascaperang cepat berbasis produktivitas manufaktur sebelum melambat karena penuaan penduduk.",
    points: [
      [1960, 6800],
      [1970, 17500],
      [1980, 26800],
      [1990, 37600],
      [2000, 40200],
      [2010, 41500],
      [2020, 43000],
      [2025, 45200],
    ],
  },
  {
    code: "mys",
    name: "Malaysia",
    shortName: "Malaysia",
    status: "transisi",
    color: "#B45309",
    noteId: "Telah berada di kelas menengah atas selama beberapa dekade dan kini berupaya naik kelas lewat semikonduktor & jasa tinggi.",
    points: [
      [1960, 3100],
      [1970, 4800],
      [1980, 8600],
      [1990, 13400],
      [2000, 19500],
      [2010, 24100],
      [2020, 27900],
      [2025, 31800],
    ],
  },
  {
    code: "chn",
    name: "Tiongkok",
    shortName: "Tiongkok",
    status: "transisi",
    color: "#75050A",
    noteId: "Akselerasi investasi dan industrialisasi cepat membawa jutaan warga ke kelas menengah atas.",
    points: [
      [1960, 1100],
      [1970, 1400],
      [1980, 2100],
      [1990, 3600],
      [2000, 6400],
      [2010, 12800],
      [2020, 19600],
      [2025, 24800],
    ],
  },
  {
    code: "tha",
    name: "Thailand",
    shortName: "Thailand",
    status: "transisi",
    color: "#66625A",
    noteId: "Contoh klasik perlambatan di kelas menengah atas akibat stagnasi produktivitas dan penuaan tenaga kerja.",
    points: [
      [1960, 2000],
      [1970, 3400],
      [1980, 5400],
      [1990, 9500],
      [2000, 12800],
      [2010, 16900],
      [2020, 18900],
      [2025, 21400],
    ],
  },
  {
    code: "bra",
    name: "Brasil",
    shortName: "Brasil",
    status: "transisi",
    color: "#9333EA",
    noteId: "Tertahan cukup lama di rentang pendapatan menengah akibat rendahnya tabungan dan pertumbuhan TFP.",
    points: [
      [1960, 4200],
      [1970, 6800],
      [1980, 11800],
      [1990, 12200],
      [2000, 13900],
      [2010, 16400],
      [2020, 15800],
      [2025, 18200],
    ],
  },
  {
    code: "vnm",
    name: "Vietnam",
    shortName: "Vietnam",
    status: "transisi",
    color: "#15803D",
    noteId: "Mengejar ketertinggalan cepat lewat keterbukaan ekspor manufaktur dan integrasi rantai pasok ASEAN.",
    points: [
      [1960, 950],
      [1970, 1150],
      [1980, 1450],
      [1990, 2300],
      [2000, 4300],
      [2010, 7400],
      [2020, 11600],
      [2025, 15200],
    ],
  },
  {
    code: "idn_hist",
    name: "Indonesia (Historis)",
    shortName: "RI Historis",
    status: "acuan",
    color: "#146C43",
    noteId: "Lintasan historis Indonesia yang stabil naik ke kelas menengah atas dan kini menuju gerbang 2045.",
    points: [
      [1960, 1400],
      [1970, 2100],
      [1980, 3900],
      [1990, 6100],
      [2000, 7600],
      [2010, 10800],
      [2020, 13200],
      [2025, 16200],
    ],
  },
];

export function loadSavedSolowScenarios(): SavedSolowScenario[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_SOLOW_SCENARIOS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.slice(0, MAX_SAVED_SCENARIOS) : [];
  } catch {
    return [];
  }
}

export function saveSolowScenario(
  name: string,
  params: SolowParams,
  ss: SolowSteadyState,
  gdp2045Ppp: number,
  exitYear: number | null
): SavedSolowScenario[] {
  const existing = loadSavedSolowScenarios();
  const cleanName = name.trim() || `Strategi RI ${existing.length + 1}`;
  const entry: SavedSolowScenario = {
    id: `sl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: cleanName.slice(0, 48),
    createdAt: new Date().toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }),
    gdp2045Ppp: Math.round(gdp2045Ppp),
    exitYear,
    steadyStateC: ss.cStar,
    tfpGrowthPct: round2(params.tfpGrowth * 100),
    savingsRatePct: round2(params.savingsRate * 100),
    params: { ...params },
  };
  const next = [entry, ...existing].slice(0, MAX_SAVED_SCENARIOS);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_SOLOW_SCENARIOS_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  }
  return next;
}

export function deleteSolowScenario(id: string): SavedSolowScenario[] {
  const next = loadSavedSolowScenarios().filter((s) => s.id !== id);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_SOLOW_SCENARIOS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }
  return next;
}

export function clearSolowScenarios(): SavedSolowScenario[] {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(STORAGE_SOLOW_SCENARIOS_KEY);
    } catch {
      // ignore
    }
  }
  return [];
}
