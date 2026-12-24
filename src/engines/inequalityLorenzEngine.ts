export type TransferProgramType = "targeted" | "universal" | "hybrid";
export type AtkinsonEpsilon = 0.5 | 1.0 | 2.0;

export interface InequalityProfile {
  id: string;
  country: string;
  shortLabel: string;
  code: string;
  periodLabel: string;
  noteId: string;
  /** Market income share across 10 deciles (D1..D10), normalized to sum = 100 */
  marketDeciles: number[];
}

export interface RedistributionParams {
  /** Average effective tax rate across income base (0..0.38) */
  taxBaseRate: number;
  /** Progressivity tilt (0 = flat proportional, 0.35 = steep progressive, negative = regressive) */
  progressivity: number;
  /** Transfer budget as % of total income (0..18) */
  transferBudgetPct: number;
  /** Program delivery architecture */
  programType: TransferProgramType;
  /** Inclusion/targeting error leaking targeted transfers to D5-D10 (0..0.60) */
  targetingLeakage: number;
  /** Okun equity-efficiency labor supply distortion elasticity (0..1.0) */
  efficiencyElasticity: number;
  /** Atkinson inequality aversion parameter */
  atkinsonEpsilon: AtkinsonEpsilon;
}

export interface DecileBreakdownRow {
  decile: number;
  label: string;
  marketSharePct: number;
  effectiveTaxRatePct: number;
  taxPaidPctIncome: number;
  transferReceivedPctIncome: number;
  disposableSharePct: number;
  netChangePctOfMarket: number;
}

export interface InequalityMetrics {
  gini: number;
  atkinson: number;
  theil: number;
  palma: number;
  s80s20: number;
  p90p10: number;
  bottom40SharePct: number;
  top10SharePct: number;
}

export interface RedistributionOutcome {
  lorenzMarket: Array<[number, number]>;
  lorenzDisposable: Array<[number, number]>;
  deciles: DecileBreakdownRow[];
  market: InequalityMetrics;
  disposable: InequalityMetrics;
  /** Reynolds-Smolensky redistributive effect = Gini_market - Gini_disposable */
  reynoldsSmolensky: number;
  /** Kakwani tax progressivity index = C_tax - Gini_market (>0 progressive, 0 flat, <0 regressive) */
  kakwani: number;
  totalTaxRevenuePct: number;
  fiscalBalancePct: number;
  /** Okun-inspired quadratic efficiency friction (% of output) */
  efficiencyLossPct: number;
  /** Share of transfer budget actually reaching bottom 40% (D1-D4) */
  proPoorEfficiencyPct: number;
  narrativeId: string;
}

export interface SensitivityPoint {
  budgetPct: number;
  giniDisposable: number;
  palmaDisposable: number;
  atkinsonDisposable: number;
  efficiencyLossPct: number;
}

export interface HistoricalGiniCountry {
  code: string;
  name: string;
  shortName: string;
  color: string;
  region: "Indonesia" | "ASEAN" | "Global";
  linkedProfileId?: string;
  noteId: string;
  /** [year, Gini coefficient 0..1] */
  points: Array<[number, number]>;
}

export interface SavedInequalityScenario {
  id: string;
  name: string;
  createdAt: string;
  profileId: string;
  countryLabel: string;
  programType: TransferProgramType;
  giniMarket: number;
  giniDisposable: number;
  reynoldsSmolensky: number;
  palmaDisposable: number;
  atkinsonDisposable: number;
  bottom40SharePct: number;
  efficiencyLossPct: number;
  params: RedistributionParams;
}

const STORAGE_INEQUALITY_KEY = "ei_inequality_scenarios_v1";
const MAX_SAVED_SCENARIOS = 6;

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function round3(n: number): number {
  return Math.round((n + Number.EPSILON) * 1000) / 1000;
}

function round4(n: number): number {
  return Math.round((n + Number.EPSILON) * 10000) / 10000;
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

export function normalizeDeciles(raw: number[]): number[] {
  const safe = raw.map((v) => Math.max(0.05, v));
  const sum = safe.reduce((a, b) => a + b, 0);
  return safe.map((v) => (v / sum) * 100);
}

export function buildLorenzCurve(shares: number[]): Array<[number, number]> {
  const norm = normalizeDeciles(shares);
  const pts: Array<[number, number]> = [[0, 0]];
  let cum = 0;
  for (let i = 0; i < norm.length; i++) {
    cum += norm[i];
    pts.push([round2((i + 1) * 10), round3(Math.min(100, cum))]);
  }
  return pts;
}

/** Exact discrete Lorenz trapezoid integration: G = 1 - 2 * integral(L(p) dp) */
export function computeGini(shares: number[]): number {
  const norm = normalizeDeciles(shares);
  const n = norm.length;
  let area = 0;
  let prevCum = 0;
  for (let i = 0; i < n; i++) {
    const cum = prevCum + norm[i] / 100;
    area += ((prevCum + cum) / 2) * (1 / n);
    prevCum = cum;
  }
  return round4(clamp(1 - 2 * area, 0, 0.9999));
}

/** Concentration index of taxShares ordered by market income rank (D1..D10) */
export function computeConcentrationIndex(valueShares: number[]): number {
  const sum = valueShares.reduce((a, b) => a + Math.max(0, b), 0);
  if (sum <= 1e-9) return 0;
  const norm = valueShares.map((v) => Math.max(0, v) / sum);
  const n = norm.length;
  let area = 0;
  let prevCum = 0;
  for (let i = 0; i < n; i++) {
    const cum = prevCum + norm[i];
    area += ((prevCum + cum) / 2) * (1 / n);
    prevCum = cum;
  }
  return round4(clamp(1 - 2 * area, -1, 1));
}

/** Exact Atkinson inequality index A(epsilon) for equally weighted deciles */
export function computeAtkinson(shares: number[], epsilon: AtkinsonEpsilon): number {
  const norm = normalizeDeciles(shares);
  const n = norm.length;
  const mean = 100 / n;

  if (Math.abs(epsilon - 1) < 1e-6) {
    const logSum = norm.reduce((s, y) => s + Math.log(Math.max(1e-6, y)), 0);
    const geomMean = Math.exp(logSum / n);
    return round4(clamp(1 - geomMean / mean, 0, 0.9999));
  }

  const power = 1 - epsilon;
  const avgPower = norm.reduce((s, y) => s + Math.pow(Math.max(1e-6, y), power), 0) / n;
  const ede = Math.pow(avgPower, 1 / power);
  return round4(clamp(1 - ede / mean, 0, 0.9999));
}

/** Exact Theil T index GE(1) */
export function computeTheil(shares: number[]): number {
  const norm = normalizeDeciles(shares);
  const n = norm.length;
  const mean = 100 / n;
  const sum = norm.reduce((s, y) => {
    const ratio = Math.max(1e-6, y) / mean;
    return s + ratio * Math.log(ratio);
  }, 0);
  return round4(Math.max(0, sum / n));
}

export function computeMetricsSuite(
  shares: number[],
  epsilon: AtkinsonEpsilon
): InequalityMetrics {
  const norm = normalizeDeciles(shares);
  const bottom40 = norm[0] + norm[1] + norm[2] + norm[3];
  const top10 = norm[9];
  const bottom20 = norm[0] + norm[1];
  const top20 = norm[8] + norm[9];

  return {
    gini: computeGini(norm),
    atkinson: computeAtkinson(norm, epsilon),
    theil: computeTheil(norm),
    palma: round2(top10 / Math.max(0.1, bottom40)),
    s80s20: round2(top20 / Math.max(0.1, bottom20)),
    p90p10: round2(norm[9] / Math.max(0.1, norm[0])),
    bottom40SharePct: round2(bottom40),
    top10SharePct: round2(top10),
  };
}

/**
 * Full 10-decile tax & transfer redistribution simulator.
 * Universal subsidy weights mirror fuel/energy consumption concentrated in upper deciles.
 */
const UNIVERSAL_SUBSIDY_WEIGHTS = [2.8, 4.2, 5.8, 7.2, 8.8, 10.4, 12.0, 14.0, 16.2, 18.6];

export function computeRedistribution(
  profile: InequalityProfile,
  rawParams: RedistributionParams
): RedistributionOutcome {
  const marketShares = normalizeDeciles(profile.marketDeciles);
  const baseTax = clamp(rawParams.taxBaseRate, 0, 0.45);
  const prog = clamp(rawParams.progressivity, -0.15, 0.40);
  const budget = clamp(rawParams.transferBudgetPct, 0, 22);
  const leakage = clamp(rawParams.targetingLeakage, 0, 0.7);
  const effElast = clamp(rawParams.efficiencyElasticity, 0, 1.0);
  const eps = rawParams.atkinsonEpsilon;

  // Step 1: Tax rates by decile (i = 0..9 -> centered tilt -1..+1)
  const rawTaxRates = marketShares.map((_, i) => {
    const pos = (i - 4.5) / 4.5; // -1 (D1) .. +1 (D10)
    return clamp(baseTax + prog * pos, 0, 0.65);
  });

  const taxPaidRaw = marketShares.map((m, i) => m * rawTaxRates[i]);
  const totalTaxRevenuePct = taxPaidRaw.reduce((a, b) => a + b, 0);

  // Step 2: Transfer weights across D1..D10
  // Targeted weights favor D1-D4 (exponentially decreasing inside bottom 4), with leakage to D5-D10
  const targetedBase = [38, 28, 20, 14]; // sums to 100
  const leakShares = [11, 13, 15, 18, 20, 23]; // sums to 100 across D5-D10
  const targetedWeights = marketShares.map((_, i) =>
    i < 4 ? (targetedBase[i] / 100) * (1 - leakage) : (leakShares[i - 4] / 100) * leakage
  );

  const univSum = UNIVERSAL_SUBSIDY_WEIGHTS.reduce((a, b) => a + b, 0);
  const universalWeights = UNIVERSAL_SUBSIDY_WEIGHTS.map((w) => w / univSum);

  const activeWeights =
    rawParams.programType === "targeted"
      ? targetedWeights
      : rawParams.programType === "universal"
      ? universalWeights
      : targetedWeights.map((w, i) => 0.5 * w + 0.5 * universalWeights[i]);

  const transferReceived = activeWeights.map((w) => w * budget);

  // Step 3: Post-tax, post-transfer disposable incomes (in % of original market total)
  const disposableAbs = marketShares.map((m, i) =>
    Math.max(0.05, m - taxPaidRaw[i] + transferReceived[i])
  );
  const disposableShares = normalizeDeciles(disposableAbs);

  // Exact pro-poor efficiency: % of transfer budget landing on D1-D4
  const proPoorSum =
    transferReceived[0] + transferReceived[1] + transferReceived[2] + transferReceived[3];
  const proPoorEfficiencyPct = budget > 0.01 ? round2((proPoorSum / budget) * 100) : 0;

  // Step 4: Metrics & Progressivity Indexes
  const market = computeMetricsSuite(marketShares, eps);
  const disposable = computeMetricsSuite(disposableShares, eps);
  const reynoldsSmolensky = round4(market.gini - disposable.gini);

  const taxConcentration = totalTaxRevenuePct > 0.01 ? computeConcentrationIndex(taxPaidRaw) : market.gini;
  const kakwani = totalTaxRevenuePct > 0.01 ? round4(taxConcentration - market.gini) : 0;

  // Okun-inspired quadratic efficiency cost (Harberger distortion proxy)
  const avgTaxSq = rawTaxRates.reduce((s, r) => s + r * r, 0) / rawTaxRates.length;
  const efficiencyLossPct = round2(effElast * avgTaxSq * 100 * 0.45);

  const deciles: DecileBreakdownRow[] = marketShares.map((m, i) => ({
    decile: i + 1,
    label: `D${i + 1}`,
    marketSharePct: round2(m),
    effectiveTaxRatePct: round2(rawTaxRates[i] * 100),
    taxPaidPctIncome: round2(taxPaidRaw[i]),
    transferReceivedPctIncome: round2(transferReceived[i]),
    disposableSharePct: round2(disposableShares[i]),
    netChangePctOfMarket: round2(((transferReceived[i] - taxPaidRaw[i]) / Math.max(0.1, m)) * 100),
  }));

  const progLabel =
    kakwani > 0.03 ? "progresif" : kakwani < -0.02 ? "regresif" : "proporsional";
  const programLabel =
    rawParams.programType === "targeted"
      ? "transfer tepat sasaran (PKH/BLT)"
      : rawParams.programType === "universal"
      ? "subsidi universal (energi/BBM)"
      : "kombinasi campuran";

  const narrativeId = `Paket pajak ${progLabel} (Kakwani ${kakwani >= 0 ? "+" : ""}${kakwani.toFixed(3)}) dan ${programLabel} senilai ${budget.toFixed(1)}% pendapatan menurunkan Gini dari ${market.gini.toFixed(3)} ke ${disposable.gini.toFixed(3)} (Reynolds–Smolensky ${reynoldsSmolensky >= 0 ? "+" : ""}${reynoldsSmolensky.toFixed(3)}). Sebanyak ${proPoorEfficiencyPct.toFixed(1)}% anggaran transfer diterima oleh 40% rumah tangga terbawah (D1–D4).`;

  return {
    lorenzMarket: buildLorenzCurve(marketShares),
    lorenzDisposable: buildLorenzCurve(disposableShares),
    deciles,
    market,
    disposable,
    reynoldsSmolensky,
    kakwani,
    totalTaxRevenuePct: round2(totalTaxRevenuePct),
    fiscalBalancePct: round2(totalTaxRevenuePct - budget),
    efficiencyLossPct,
    proPoorEfficiencyPct,
    narrativeId,
  };
}

/** Sensitivity sweep varying transfer budget from 0% to 16% of income */
export function buildSensitivitySweep(
  profile: InequalityProfile,
  baseParams: RedistributionParams
): SensitivityPoint[] {
  const budgets = [0, 2, 4, 6, 8, 10, 12, 14, 16];
  return budgets.map((b) => {
    const out = computeRedistribution(profile, {
      ...baseParams,
      transferBudgetPct: b,
    });
    return {
      budgetPct: b,
      giniDisposable: out.disposable.gini,
      palmaDisposable: out.disposable.palma,
      atkinsonDisposable: out.disposable.atkinson,
      efficiencyLossPct: out.efficiencyLossPct,
    };
  });
}

export const INEQUALITY_PROFILES: InequalityProfile[] = [
  {
    id: "idn_2024",
    country: "Indonesia (Pasca-Pandemi 2024)",
    shortLabel: "RI 2024",
    code: "IDN",
    periodLabel: "2024 · Terkalibrasi BPS/WB",
    noteId: "Distribusi pengeluaran/pendapatan pasar ilustratif dengan Gini pasar ~0.41 sebelum redistribusi pajak & bansos PKH/BLT menuju ~0.379.",
    marketDeciles: [2.7, 3.8, 4.7, 5.7, 6.9, 8.2, 10.0, 12.6, 16.4, 29.0],
  },
  {
    id: "idn_2013_peak",
    country: "Indonesia (Puncak Boom Komoditas 2013)",
    shortLabel: "RI 2013",
    code: "IDN13",
    periodLabel: "2013 · Puncak Historis",
    noteId: "Masa puncak kenaikan harga komoditas ketika ketimpangan melebar ke sekitar 0.413 sebelum perluasan program PKH & Dana Desa.",
    marketDeciles: [2.4, 3.4, 4.3, 5.3, 6.5, 7.9, 9.8, 12.4, 16.6, 31.4],
  },
  {
    id: "nordic_swe",
    country: "Swedia / Model Nordik",
    shortLabel: "Nordik",
    code: "SWE",
    periodLabel: "Acuan Rendah · OECD",
    noteId: "Kombinasi pajak progresif kuat, pendidikan publik merata, dan jaring pengaman sosial universal.",
    marketDeciles: [3.9, 5.2, 6.3, 7.4, 8.5, 9.7, 11.1, 12.8, 15.2, 19.9],
  },
  {
    id: "korea_kor",
    country: "Korea Selatan",
    shortLabel: "Korea Sel.",
    code: "KOR",
    periodLabel: "Benchmark Asia Maju",
    noteId: "Contoh negara Asia yang berhasil mempertahankan pertumbuhan cepat dengan ketimpangan moderat.",
    marketDeciles: [3.1, 4.4, 5.6, 6.7, 7.9, 9.2, 10.9, 13.0, 16.0, 23.2],
  },
  {
    id: "usa_modern",
    country: "Amerika Serikat",
    shortLabel: "AS",
    code: "USA",
    periodLabel: "Benchmark Negara Maju",
    noteId: "Ketimpangan pendapatan pasar tinggi akibat premi keterampilan dan konsentrasi pendapatan modal di D10.",
    marketDeciles: [1.8, 3.1, 4.2, 5.4, 6.8, 8.4, 10.4, 13.1, 16.8, 30.0],
  },
  {
    id: "brazil_bra",
    country: "Brasil",
    shortLabel: "Brasil",
    code: "BRA",
    periodLabel: "Benchmark Amerika Latin",
    noteId: "Ketimpangan historis tinggi yang sempat turun tajam selama ekspansi program Bolsa Família.",
    marketDeciles: [1.2, 2.1, 3.0, 4.0, 5.2, 6.7, 8.8, 12.0, 17.5, 39.5],
  },
  {
    id: "south_africa",
    country: "Afrika Selatan",
    shortLabel: "Afrika Sel.",
    code: "ZAF",
    periodLabel: "Ketimpangan Ekstrem",
    noteId: "Salah satu ketimpangan tertinggi di dunia dengan lebih dari separuh pendapatan pada 10% teratas.",
    marketDeciles: [0.8, 1.5, 2.2, 3.0, 4.1, 5.5, 7.6, 11.1, 17.8, 46.4],
  },
];

export const HISTORICAL_GINI_SERIES: HistoricalGiniCountry[] = [
  {
    code: "IDN",
    name: "Indonesia",
    shortName: "Indonesia",
    color: "#E3120B",
    region: "Indonesia",
    linkedProfileId: "idn_2024",
    noteId: "Turun sesaat pasca-krisis 1998, melebar ke puncak ~0.413 pada boom komoditas 2011–2014, lalu mereda di kisaran 0.379 pada 2024.",
    points: [
      [1990, 0.320],
      [1996, 0.356],
      [1999, 0.312],
      [2005, 0.362],
      [2010, 0.378],
      [2013, 0.413],
      [2016, 0.394],
      [2019, 0.380],
      [2020, 0.385],
      [2022, 0.381],
      [2024, 0.379],
    ],
  },
  {
    code: "KOR",
    name: "Korea Selatan",
    shortName: "Korea Sel.",
    color: "#006BA2",
    region: "Global",
    linkedProfileId: "korea_kor",
    noteId: "Relatif stabil rendah dengan penguatan jaring pengaman sosial bertahap.",
    points: [
      [1990, 0.295],
      [1996, 0.298],
      [1999, 0.318],
      [2005, 0.316],
      [2010, 0.320],
      [2013, 0.315],
      [2016, 0.312],
      [2019, 0.314],
      [2020, 0.322],
      [2022, 0.316],
      [2024, 0.314],
    ],
  },
  {
    code: "SWE",
    name: "Swedia (Nordik)",
    shortName: "Swedia",
    color: "#146C43",
    region: "Global",
    linkedProfileId: "nordic_swe",
    noteId: "Tolok ukur global redistribusi efektif pasca-pajak dan transfer.",
    points: [
      [1990, 0.245],
      [1996, 0.254],
      [1999, 0.262],
      [2005, 0.268],
      [2010, 0.275],
      [2013, 0.281],
      [2016, 0.282],
      [2019, 0.278],
      [2020, 0.274],
      [2022, 0.276],
      [2024, 0.276],
    ],
  },
  {
    code: "MYS",
    name: "Malaysia",
    shortName: "Malaysia",
    color: "#B45309",
    region: "ASEAN",
    noteId: "Tren menurun jangka panjang sejak 1990-an meski masih sedikit di atas Indonesia.",
    points: [
      [1990, 0.462],
      [1996, 0.455],
      [1999, 0.443],
      [2005, 0.441],
      [2010, 0.431],
      [2013, 0.415],
      [2016, 0.401],
      [2019, 0.407],
      [2020, 0.411],
      [2022, 0.404],
      [2024, 0.402],
    ],
  },
  {
    code: "VNM",
    name: "Vietnam",
    shortName: "Vietnam",
    color: "#3EBCD2",
    region: "ASEAN",
    noteId: "Ketimpangan moderat dengan urbanisasi cepat di sekitar Hanoi dan Ho Chi Minh City.",
    points: [
      [1990, 0.356],
      [1996, 0.355],
      [1999, 0.364],
      [2005, 0.368],
      [2010, 0.393],
      [2013, 0.376],
      [2016, 0.353],
      [2019, 0.357],
      [2020, 0.368],
      [2022, 0.361],
      [2024, 0.358],
    ],
  },
  {
    code: "USA",
    name: "Amerika Serikat",
    shortName: "AS",
    color: "#66625A",
    region: "Global",
    linkedProfileId: "usa_modern",
    noteId: "Tren melebar sejak 1990 akibat polarisasi upah teknologi dan pendapatan modal.",
    points: [
      [1990, 0.382],
      [1996, 0.398],
      [1999, 0.402],
      [2005, 0.405],
      [2010, 0.408],
      [2013, 0.410],
      [2016, 0.411],
      [2019, 0.415],
      [2020, 0.398],
      [2022, 0.413],
      [2024, 0.412],
    ],
  },
  {
    code: "BRA",
    name: "Brasil",
    shortName: "Brasil",
    color: "#75050A",
    region: "Global",
    linkedProfileId: "brazil_bra",
    noteId: "Penurunan tajam pada 2000-an ditopang program transfer tunai bersyarat Bolsa Família.",
    points: [
      [1990, 0.605],
      [1996, 0.592],
      [1999, 0.586],
      [2005, 0.563],
      [2010, 0.533],
      [2013, 0.528],
      [2016, 0.533],
      [2019, 0.535],
      [2020, 0.489],
      [2022, 0.520],
      [2024, 0.518],
    ],
  },
  {
    code: "ZAF",
    name: "Afrika Selatan",
    shortName: "Afrika Sel.",
    color: "#9333EA",
    region: "Global",
    linkedProfileId: "south_africa",
    noteId: "Tinggi secara struktural akibat ketimpangan historis akses lahan dan pasar kerja.",
    points: [
      [1990, 0.593],
      [1996, 0.608],
      [1999, 0.618],
      [2005, 0.648],
      [2010, 0.634],
      [2013, 0.632],
      [2016, 0.630],
      [2019, 0.630],
      [2020, 0.632],
      [2022, 0.628],
      [2024, 0.625],
    ],
  },
];

export const DEFAULT_REDISTRIBUTION_PARAMS: RedistributionParams = {
  taxBaseRate: 0.14,
  progressivity: 0.12,
  transferBudgetPct: 3.5,
  programType: "targeted",
  targetingLeakage: 0.22,
  efficiencyElasticity: 0.35,
  atkinsonEpsilon: 1.0,
};

export function loadSavedInequalityScenarios(): SavedInequalityScenario[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_INEQUALITY_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.slice(0, MAX_SAVED_SCENARIOS) : [];
  } catch {
    return [];
  }
}

export function saveInequalityScenario(
  name: string,
  profile: InequalityProfile,
  params: RedistributionParams,
  outcome: RedistributionOutcome
): SavedInequalityScenario[] {
  const existing = loadSavedInequalityScenarios();
  const cleanName = name.trim() || `${profile.shortLabel} · ${params.programType}`;
  const entry: SavedInequalityScenario = {
    id: `iq_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: cleanName.slice(0, 48),
    createdAt: new Date().toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }),
    profileId: profile.id,
    countryLabel: profile.shortLabel,
    programType: params.programType,
    giniMarket: outcome.market.gini,
    giniDisposable: outcome.disposable.gini,
    reynoldsSmolensky: outcome.reynoldsSmolensky,
    palmaDisposable: outcome.disposable.palma,
    atkinsonDisposable: outcome.disposable.atkinson,
    bottom40SharePct: outcome.disposable.bottom40SharePct,
    efficiencyLossPct: outcome.efficiencyLossPct,
    params: { ...params },
  };
  const next = [entry, ...existing].slice(0, MAX_SAVED_SCENARIOS);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_INEQUALITY_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }
  return next;
}

export function deleteInequalityScenario(id: string): SavedInequalityScenario[] {
  const next = loadSavedInequalityScenarios().filter((s) => s.id !== id);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_INEQUALITY_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }
  return next;
}

export function clearInequalityScenarios(): SavedInequalityScenario[] {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(STORAGE_INEQUALITY_KEY);
    } catch {
      // ignore
    }
  }
  return [];
}
