/**
 * Oligopoly & Game Theory Mathematical Engine
 * Pure TypeScript solver for:
 * - Differentiated & Homogeneous Cournot Duopoly (with corner solutions & isoprofit contours)
 * - Stackelberg Leader-Follower Sequential Quantity Competition
 * - Differentiated & Homogeneous Bertrand Price Competition (Singh-Vives utility framework)
 * - Joint-Profit Cartel & Grim Trigger Repeated Game stability (Folk Theorem)
 * - Perfect Competition Benchmark, Consumer/Producer Surplus, DWL, Lerner Index, HHI
 * - Iterated Best-Response (Cournot/Bertrand Tatonnement) trajectory
 * - N-Firm Symmetric Cournot convergence
 * - 2x2 Normal-Form Game Solver (Dominant Strategies, IESDS, Pure NE, Mixed NE, Pareto)
 */

export type OligopolyRegime =
  | "cournot"
  | "bertrand"
  | "stackelberg"
  | "cartel"
  | "perfect_competition";

export interface OligopolyParams {
  /** Demand choke price intercept (a > 0) */
  demandInterceptA: number;
  /** Demand slope (b > 0) */
  demandSlopeB: number;
  /** Marginal cost of Firm 1 (c1 >= 0) */
  marginalCost1: number;
  /** Marginal cost of Firm 2 (c2 >= 0) */
  marginalCost2: number;
  /** Fixed cost of Firm 1 (F1 >= 0) */
  fixedCost1: number;
  /** Fixed cost of Firm 2 (F2 >= 0) */
  fixedCost2: number;
  /** Product substitutability gamma in [0, 1]. 0 = independent monopolies, 1 = homogeneous goods */
  substitutability: number;
  /** Active firm count for N-firm extension */
  firmCountN: number;
}

export interface EquilibriumOutcome {
  regime: OligopolyRegime;
  label: string;
  q1: number;
  q2: number;
  totalQ: number;
  p1: number;
  p2: number;
  avgPrice: number;
  profit1: number;
  profit2: number;
  totalProfit: number;
  /** Producer surplus excluding fixed costs */
  producerSurplus: number;
  consumerSurplus: number;
  totalWelfare: number;
  deadweightLoss: number;
  lerner1: number;
  lerner2: number;
  avgLerner: number;
  share1: number;
  share2: number;
  /** Herfindahl-Hirschman Index on 0 - 10,000 scale */
  hhi: number;
  isCornerSolution: boolean;
  cornerNote?: string;
}

export interface BestResponseStep {
  iteration: number;
  actor: "start" | "firm1" | "firm2";
  x: number; // q1 or p1
  y: number; // q2 or p2
  payoff1: number;
  payoff2: number;
}

export interface CartelStabilityAnalysis {
  cartelQ1: number;
  cartelQ2: number;
  cartelP1: number;
  cartelP2: number;
  cartelProfit1: number;
  cartelProfit2: number;
  defectStrategy1: number;
  defectStrategy2: number;
  defectProfit1: number;
  defectProfit2: number;
  punishmentProfit1: number;
  punishmentProfit2: number;
  minDiscountFactor1: number | null;
  minDiscountFactor2: number | null;
  bindingDiscountFactor: number | null;
}

export interface NFirmConvergenceRow {
  n: number;
  qPerFirm: number;
  totalQ: number;
  price: number;
  profitPerFirm: number;
  totalProfit: number;
  consumerSurplus: number;
  deadweightLoss: number;
  lernerIndex: number;
  hhi: number;
}

export interface NormalFormMatrix {
  id: string;
  title: string;
  subtitle: string;
  p1Name: string;
  p2Name: string;
  p1Strategies: [string, string];
  p2Strategies: [string, string];
  /** payoffs[row][col] = [p1Payoff, p2Payoff] */
  payoffs: [[[number, number], [number, number]], [[number, number], [number, number]]];
}

export interface NormalFormSolution {
  p1BestResponses: Array<{ row: number; col: number }>;
  p2BestResponses: Array<{ row: number; col: number }>;
  pureNashEquilibria: Array<{ row: number; col: number }>;
  paretoOptimalCells: Array<{ row: number; col: number }>;
  p1Dominant: { index: number; type: "strict" | "weak" } | null;
  p2Dominant: { index: number; type: "strict" | "weak" } | null;
  mixedNash: {
    exists: boolean;
    isDegenerate: boolean;
    pRow0: number; // Probability P1 plays strategy 0
    qCol0: number; // Probability P2 plays strategy 0
    expectedP1: number;
    expectedP2: number;
    explanation: string;
  };
  iesdsSteps: string[];
  isPrisonersDilemma: boolean;
}

const EPS = 1e-6;

function clampNonNegative(v: number): number {
  return Number.isFinite(v) ? Math.max(0, v) : 0;
}

function round(v: number, digits = 2): number {
  if (!Number.isFinite(v)) return 0;
  const factor = Math.pow(10, digits);
  return Math.round(v * factor) / factor;
}

/** Inverse demand P_i(q1, q2) = a - b(q_i + gamma * q_j) */
export function inverseDemand(
  qSelf: number,
  qOther: number,
  params: OligopolyParams
): number {
  const { demandInterceptA: a, demandSlopeB: b, substitutability: g } = params;
  return Math.max(0, a - b * (qSelf + g * qOther));
}

/** Direct demand under Singh-Vives quadratic utility for gamma in [0, 1) */
export function directBertrandDemand(
  pSelf: number,
  pOther: number,
  params: OligopolyParams
): number {
  const { demandInterceptA: a, demandSlopeB: b, substitutability: g } = params;
  if (g >= 0.9999) {
    // Homogeneous goods Bertrand allocation (winner takes all at lower price)
    if (pSelf < pOther - EPS) return Math.max(0, (a - pSelf) / b);
    if (Math.abs(pSelf - pOther) <= EPS) return Math.max(0, (a - pSelf) / (2 * b));
    return 0;
  }
  const raw = (a * (1 - g) - pSelf + g * pOther) / (b * (1 - g * g));
  if (raw <= 0) return 0;
  // Check if rival would have negative quantity (monopoly regime for self)
  const rivalRaw = (a * (1 - g) - pOther + g * pSelf) / (b * (1 - g * g));
  if (rivalRaw <= 0) {
    return Math.max(0, (a - pSelf) / b);
  }
  return raw;
}

/** Consumer surplus from quadratic utility U = a(q1+q2) - 0.5*b*(q1^2 + q2^2 + 2*gamma*q1*q2) - p1*q1 - p2*q2 */
export function computeConsumerSurplus(
  q1: number,
  q2: number,
  params: OligopolyParams
): number {
  const { demandSlopeB: b, substitutability: g } = params;
  return Math.max(0, 0.5 * b * (q1 * q1 + q2 * q2 + 2 * g * q1 * q2));
}

/** Cournot Best Response quantity BR_1(q2) */
export function cournotBR1(q2: number, params: OligopolyParams): number {
  const { demandInterceptA: a, demandSlopeB: b, marginalCost1: c1, substitutability: g } = params;
  return Math.max(0, (a - c1 - b * g * q2) / (2 * b));
}

/** Cournot Best Response quantity BR_2(q1) */
export function cournotBR2(q1: number, params: OligopolyParams): number {
  const { demandInterceptA: a, demandSlopeB: b, marginalCost2: c2, substitutability: g } = params;
  return Math.max(0, (a - c2 - b * g * q1) / (2 * b));
}

/** Bertrand Best Response price BR_1(p2) */
export function bertrandBR1(p2: number, params: OligopolyParams): number {
  const { demandInterceptA: a, marginalCost1: c1, substitutability: g } = params;
  if (g >= 0.9999) {
    // Undercut rival down to own marginal cost, capped at monopoly price
    const pMono = Math.max(c1, (a + c1) / 2);
    if (p2 > pMono) return pMono;
    return Math.max(c1, p2);
  }
  return Math.max(c1, (a * (1 - g) + c1 + g * p2) / 2);
}

/** Bertrand Best Response price BR_2(p1) */
export function bertrandBR2(p1: number, params: OligopolyParams): number {
  const { demandInterceptA: a, marginalCost2: c2, substitutability: g } = params;
  if (g >= 0.9999) {
    const pMono = Math.max(c2, (a + c2) / 2);
    if (p1 > pMono) return pMono;
    return Math.max(c2, p1);
  }
  return Math.max(c2, (a * (1 - g) + c2 + g * p1) / 2);
}

export function evaluateQuantityProfile(
  q1Raw: number,
  q2Raw: number,
  params: OligopolyParams,
  regime: OligopolyRegime,
  label: string,
  isCornerSolution = false,
  cornerNote?: string
): EquilibriumOutcome {
  const q1 = clampNonNegative(q1Raw);
  const q2 = clampNonNegative(q2Raw);
  const totalQ = q1 + q2;
  const p1 = q1 > EPS ? inverseDemand(q1, q2, params) : inverseDemand(0, q2, params);
  const p2 = q2 > EPS ? inverseDemand(q2, q1, params) : inverseDemand(0, q1, params);
  const avgPrice = totalQ > EPS ? (p1 * q1 + p2 * q2) / totalQ : params.demandInterceptA;

  const ps1 = (p1 - params.marginalCost1) * q1;
  const ps2 = (p2 - params.marginalCost2) * q2;
  const producerSurplus = ps1 + ps2;
  const profit1 = ps1 - params.fixedCost1;
  const profit2 = ps2 - params.fixedCost2;
  const consumerSurplus = computeConsumerSurplus(q1, q2, params);
  const totalWelfare = consumerSurplus + producerSurplus;

  const lerner1 = p1 > EPS ? (p1 - params.marginalCost1) / p1 : 0;
  const lerner2 = p2 > EPS ? (p2 - params.marginalCost2) / p2 : 0;
  const avgLerner = totalQ > EPS ? (lerner1 * q1 + lerner2 * q2) / totalQ : 0;

  const share1 = totalQ > EPS ? q1 / totalQ : 0;
  const share2 = totalQ > EPS ? q2 / totalQ : 0;
  const hhi = Math.pow(share1 * 100, 2) + Math.pow(share2 * 100, 2);

  return {
    regime,
    label,
    q1,
    q2,
    totalQ,
    p1,
    p2,
    avgPrice,
    profit1,
    profit2,
    totalProfit: profit1 + profit2,
    producerSurplus,
    consumerSurplus,
    totalWelfare,
    deadweightLoss: 0, // Filled after comparing against Perfect Competition
    lerner1,
    lerner2,
    avgLerner,
    share1,
    share2,
    hhi,
    isCornerSolution,
    cornerNote,
  };
}

export function evaluatePriceProfile(
  p1Raw: number,
  p2Raw: number,
  params: OligopolyParams,
  regime: OligopolyRegime = "bertrand",
  label = "Bertrand–Nash"
): EquilibriumOutcome {
  const p1 = clampNonNegative(p1Raw);
  const p2 = clampNonNegative(p2Raw);
  const q1 = directBertrandDemand(p1, p2, params);
  const q2 = directBertrandDemand(p2, p1, params);
  const totalQ = q1 + q2;
  const avgPrice = totalQ > EPS ? (p1 * q1 + p2 * q2) / totalQ : Math.min(p1, p2);

  const ps1 = (p1 - params.marginalCost1) * q1;
  const ps2 = (p2 - params.marginalCost2) * q2;
  const producerSurplus = ps1 + ps2;
  const profit1 = ps1 - params.fixedCost1;
  const profit2 = ps2 - params.fixedCost2;
  const consumerSurplus = computeConsumerSurplus(q1, q2, params);
  const totalWelfare = consumerSurplus + producerSurplus;

  const lerner1 = p1 > EPS && q1 > EPS ? (p1 - params.marginalCost1) / p1 : 0;
  const lerner2 = p2 > EPS && q2 > EPS ? (p2 - params.marginalCost2) / p2 : 0;
  const avgLerner = totalQ > EPS ? (lerner1 * q1 + lerner2 * q2) / totalQ : 0;

  const share1 = totalQ > EPS ? q1 / totalQ : 0;
  const share2 = totalQ > EPS ? q2 / totalQ : 0;
  const hhi = Math.pow(share1 * 100, 2) + Math.pow(share2 * 100, 2);

  return {
    regime,
    label,
    q1,
    q2,
    totalQ,
    p1,
    p2,
    avgPrice,
    profit1,
    profit2,
    totalProfit: profit1 + profit2,
    producerSurplus,
    consumerSurplus,
    totalWelfare,
    deadweightLoss: 0,
    lerner1,
    lerner2,
    avgLerner,
    share1,
    share2,
    hhi,
    isCornerSolution: q1 <= EPS || q2 <= EPS,
  };
}

/** Perfect Competition Equilibrium (P_i = c_i) */
export function solvePerfectCompetition(params: OligopolyParams): EquilibriumOutcome {
  const { demandInterceptA: a, demandSlopeB: b, marginalCost1: c1, marginalCost2: c2, substitutability: g } = params;
  if (g >= 0.9999) {
    // Homogeneous goods: lowest cost producer serves market at P = min(c1, c2)
    if (c1 < c2 - EPS) {
      const q1 = Math.max(0, (a - c1) / b);
      return evaluateQuantityProfile(q1, 0, params, "perfect_competition", "Persaingan Sempurna", true, "Perusahaan 1 melayani seluruh pasar pada P = c₁");
    }
    if (c2 < c1 - EPS) {
      const q2 = Math.max(0, (a - c2) / b);
      return evaluateQuantityProfile(0, q2, params, "perfect_competition", "Persaingan Sempurna", true, "Perusahaan 2 melayani seluruh pasar pada P = c₂");
    }
    const q = Math.max(0, (a - c1) / (2 * b));
    return evaluateQuantityProfile(q, q, params, "perfect_competition", "Persaingan Sempurna");
  }

  // Differentiated goods social planner: P_i = c_i => a - b(q_i + g*q_j) = c_i
  const det = b * (1 - g * g);
  let q1 = ((a - c1) - g * (a - c2)) / det;
  let q2 = ((a - c2) - g * (a - c1)) / det;
  let corner = false;
  let note: string | undefined;

  if (q1 < 0 && q2 < 0) {
    q1 = 0;
    q2 = 0;
    corner = true;
    note = "Biaya marjinal melebihi harga maksimum pasar.";
  } else if (q1 < 0) {
    q1 = 0;
    q2 = Math.max(0, (a - c2) / b);
    corner = true;
    note = "Solusi sudut: Perusahaan 1 keluar dari pasar karena c₁ terlalu tinggi.";
  } else if (q2 < 0) {
    q2 = 0;
    q1 = Math.max(0, (a - c1) / b);
    corner = true;
    note = "Solusi sudut: Perusahaan 2 keluar dari pasar karena c₂ terlalu tinggi.";
  }

  return evaluateQuantityProfile(q1, q2, params, "perfect_competition", "Persaingan Sempurna", corner, note);
}

/** Cournot-Nash Equilibrium with corner-solution handling */
export function solveCournot(params: OligopolyParams): EquilibriumOutcome {
  const { demandInterceptA: a, demandSlopeB: b, marginalCost1: c1, marginalCost2: c2, substitutability: g } = params;
  const denom = b * (4 - g * g);
  let q1 = (a * (2 - g) - 2 * c1 + g * c2) / denom;
  let q2 = (a * (2 - g) - 2 * c2 + g * c1) / denom;
  let corner = false;
  let note: string | undefined;

  if (q1 <= 0 && q2 <= 0) {
    q1 = 0;
    q2 = 0;
    corner = true;
    note = "Pasar tidak layak produksi (a ≤ c₁ dan c₂).";
  } else if (q2 <= 0) {
    q2 = 0;
    q1 = Math.max(0, (a - c1) / (2 * b));
    corner = true;
    note = "Monopoli de facto: Perusahaan 2 terdorong keluar karena keunggulan biaya Perusahaan 1.";
  } else if (q1 <= 0) {
    q1 = 0;
    q2 = Math.max(0, (a - c2) / (2 * b));
    corner = true;
    note = "Monopoli de facto: Perusahaan 1 terdorong keluar karena keunggulan biaya Perusahaan 2.";
  }

  return evaluateQuantityProfile(q1, q2, params, "cournot", "Cournot–Nash", corner, note);
}

/** Stackelberg Leader (Firm 1) - Follower (Firm 2) Sequential Equilibrium */
export function solveStackelberg(params: OligopolyParams): EquilibriumOutcome {
  const { demandInterceptA: a, demandSlopeB: b, marginalCost1: c1, marginalCost2: c2, substitutability: g } = params;
  const interiorDenom = 2 * b * (2 - g * g);
  const q1Interior = (a * (2 - g) - 2 * c1 + g * c2) / interiorDenom;
  const q2Interior = cournotBR2(Math.max(0, q1Interior), params);

  let q1 = q1Interior;
  let q2 = q2Interior;
  let corner = false;
  let note: string | undefined;

  if (q1Interior <= 0) {
    q1 = 0;
    q2 = Math.max(0, (a - c2) / (2 * b));
    corner = true;
    note = "Pemimpin (Perusahaan 1) memilih tidak berproduksi karena c₁ terlalu tinggi.";
  } else if (q2Interior <= 0) {
    // Leader can act as monopolist OR limit-produce to deter Firm 2
    const qMono1 = Math.max(0, (a - c1) / (2 * b));
    const qDeter = g > EPS ? Math.max(0, (a - c2) / (b * g)) : qMono1;
    q1 = Math.max(qMono1, qDeter);
    q2 = 0;
    corner = true;
    note =
      qDeter > qMono1
        ? "Limit pricing / deterrence: Pemimpin memproduksi lebih banyak untuk mencegah masuknya Perusahaan 2."
        : "Monopoli murni oleh Pemimpin (Perusahaan 1).";
  }

  return evaluateQuantityProfile(q1, q2, params, "stackelberg", "Stackelberg (P1 Pemimpin)", corner, note);
}

/** Cartel / Collusive Joint Profit Maximization (symmetric split when equal costs, efficient split otherwise) */
export function solveCartel(params: OligopolyParams): EquilibriumOutcome {
  const { demandInterceptA: a, demandSlopeB: b, marginalCost1: c1, marginalCost2: c2, substitutability: g } = params;

  if (g >= 0.9999) {
    // Homogeneous cartel: maximize joint profit using equal average cost quota for realism,
    // or if symmetric costs it's identical to monopoly split 50/50.
    const cAvg = (c1 + c2) / 2;
    const totalQ = Math.max(0, (a - cAvg) / (2 * b));
    const q1 = totalQ / 2;
    const q2 = totalQ / 2;
    return evaluateQuantityProfile(
      q1,
      q2,
      params,
      "cartel",
      "Kartel / Kolusi",
      false,
      Math.abs(c1 - c2) > EPS ? "Kuota produksi dibagi rata (50:50) berdasarkan biaya rata-rata." : undefined
    );
  }

  // Differentiated joint-profit maximization:
  // d(pi1+pi2)/dq1 = a - 2b*q1 - 2b*g*q2 - c1 = 0
  const det = 2 * b * (1 - g * g);
  let q1 = ((a - c1) - g * (a - c2)) / det;
  let q2 = ((a - c2) - g * (a - c1)) / det;
  let corner = false;
  let note: string | undefined;

  if (q1 <= 0 && q2 <= 0) {
    q1 = 0;
    q2 = 0;
    corner = true;
  } else if (q2 <= 0) {
    q2 = 0;
    q1 = Math.max(0, (a - c1) / (2 * b));
    corner = true;
    note = "Kolusi menghentikan operasi Perusahaan 2 yang kurang efisien.";
  } else if (q1 <= 0) {
    q1 = 0;
    q2 = Math.max(0, (a - c2) / (2 * b));
    corner = true;
    note = "Kolusi menghentikan operasi Perusahaan 1 yang kurang efisien.";
  }

  return evaluateQuantityProfile(q1, q2, params, "cartel", "Kartel / Kolusi", corner, note);
}

/** Bertrand-Nash Price Competition (exact homogeneous Paradox + Singh-Vives differentiated) */
export function solveBertrand(params: OligopolyParams): EquilibriumOutcome {
  const { demandInterceptA: a, marginalCost1: c1, marginalCost2: c2, substitutability: g } = params;

  if (g >= 0.9999) {
    // Classic Homogeneous Bertrand Paradox
    if (Math.abs(c1 - c2) <= EPS) {
      const p = Math.max(0, c1);
      const qTotal = Math.max(0, (a - p) / params.demandSlopeB);
      return evaluateQuantityProfile(
        qTotal / 2,
        qTotal / 2,
        params,
        "bertrand",
        "Bertrand–Nash",
        false,
        "Paradoks Bertrand: P₁ = P₂ = MC dengan laba ekonomi nol (sebelum biaya tetap)."
      );
    }
    const lowFirmIs1 = c1 < c2;
    const pMonoLow = (a + Math.min(c1, c2)) / 2;
    const pLimit = Math.min(pMonoLow, Math.max(c1, c2));
    const qWinner = Math.max(0, (a - pLimit) / params.demandSlopeB);
    const outcome = evaluateQuantityProfile(
      lowFirmIs1 ? qWinner : 0,
      lowFirmIs1 ? 0 : qWinner,
      params,
      "bertrand",
      "Bertrand–Nash",
      true,
      lowFirmIs1
        ? "Limit Pricing: Perusahaan 1 menetapkan P₁ ≈ c₂ dan menguasai 100% pasar."
        : "Limit Pricing: Perusahaan 2 menetapkan P₂ ≈ c₁ dan menguasai 100% pasar."
    );
    return {
      ...outcome,
      p1: lowFirmIs1 ? pLimit : c2,
      p2: lowFirmIs1 ? c1 : pLimit,
      avgPrice: pLimit,
      profit1: lowFirmIs1 ? (pLimit - c1) * qWinner - params.fixedCost1 : -params.fixedCost1,
      profit2: lowFirmIs1 ? -params.fixedCost2 : (pLimit - c2) * qWinner - params.fixedCost2,
      totalProfit: (pLimit - Math.min(c1, c2)) * qWinner - params.fixedCost1 - params.fixedCost2,
      producerSurplus: (pLimit - Math.min(c1, c2)) * qWinner,
      totalWelfare: outcome.consumerSurplus + (pLimit - Math.min(c1, c2)) * qWinner,
      lerner1: lowFirmIs1 && pLimit > EPS ? (pLimit - c1) / pLimit : 0,
      lerner2: !lowFirmIs1 && pLimit > EPS ? (pLimit - c2) / pLimit : 0,
      avgLerner: pLimit > EPS ? (pLimit - Math.min(c1, c2)) / pLimit : 0,
    };
  }

  // Differentiated Bertrand-Nash (interior solution)
  const denom = 4 - g * g;
  const p1 = Math.max(c1, (a * (1 - g) * (2 + g) + 2 * c1 + g * c2) / denom);
  const p2 = Math.max(c2, (a * (1 - g) * (2 + g) + 2 * c2 + g * c1) / denom);
  const out = evaluatePriceProfile(p1, p2, params, "bertrand", "Bertrand–Nash");
  return out;
}

/** Solve all 5 market structures together with consistent Deadweight Loss relative to Perfect Competition */
export function solveAllRegimes(params: OligopolyParams): {
  perfectCompetition: EquilibriumOutcome;
  bertrand: EquilibriumOutcome;
  cournot: EquilibriumOutcome;
  stackelberg: EquilibriumOutcome;
  cartel: EquilibriumOutcome;
  list: EquilibriumOutcome[];
} {
  const pc = solvePerfectCompetition(params);
  const maxWelfare = pc.totalWelfare;
  const attachDwl = (o: EquilibriumOutcome): EquilibriumOutcome => ({
    ...o,
    deadweightLoss: Math.max(0, maxWelfare - o.totalWelfare),
  });

  const perfectCompetition = attachDwl(pc);
  const bertrand = attachDwl(solveBertrand(params));
  const cournot = attachDwl(solveCournot(params));
  const stackelberg = attachDwl(solveStackelberg(params));
  const cartel = attachDwl(solveCartel(params));

  return {
    perfectCompetition,
    bertrand,
    cournot,
    stackelberg,
    cartel,
    list: [cartel, stackelberg, cournot, bertrand, perfectCompetition],
  };
}

/** Generate Cournot isoprofit contour q2(q1) for Firm 1 given target operating profit (excluding F1) */
export function buildCournotIsoprofitFirm1(
  targetOperatingProfit: number,
  params: OligopolyParams,
  qGrid: number[]
): Array<number | null> {
  const { demandInterceptA: a, demandSlopeB: b, marginalCost1: c1, substitutability: g } = params;
  if (g <= EPS) return qGrid.map(() => null);
  return qGrid.map((q1) => {
    if (q1 <= 0.5) return null;
    const q2 = (a - c1 - b * q1 - targetOperatingProfit / q1) / (b * g);
    if (!Number.isFinite(q2) || q2 < 0 || q2 > (a / b) * 1.15) return null;
    return round(q2, 2);
  });
}

/** Compute Iterated Best-Response (Cobweb / Tatonnement) convergence path */
export function computeBestResponsePath(
  mode: "cournot" | "bertrand",
  startX: number,
  startY: number,
  params: OligopolyParams,
  maxSteps = 12
): BestResponseStep[] {
  const evalFn = (x: number, y: number) =>
    mode === "cournot"
      ? evaluateQuantityProfile(x, y, params, "cournot", "Manual")
      : evaluatePriceProfile(x, y, params, "bertrand", "Manual");

  const startOut = evalFn(startX, startY);
  const steps: BestResponseStep[] = [
    {
      iteration: 0,
      actor: "start",
      x: round(startX, 2),
      y: round(startY, 2),
      payoff1: round(startOut.profit1, 2),
      payoff2: round(startOut.profit2, 2),
    },
  ];

  let curX = startX;
  let curY = startY;

  for (let i = 1; i <= maxSteps; i++) {
    const isFirm1 = i % 2 === 1;
    const nextX = isFirm1
      ? mode === "cournot"
        ? cournotBR1(curY, params)
        : bertrandBR1(curY, params)
      : curX;
    const nextY = !isFirm1
      ? mode === "cournot"
        ? cournotBR2(curX, params)
        : bertrandBR2(curX, params)
      : curY;

    const delta = Math.abs(nextX - curX) + Math.abs(nextY - curY);
    curX = nextX;
    curY = nextY;
    const out = evalFn(curX, curY);
    steps.push({
      iteration: i,
      actor: isFirm1 ? "firm1" : "firm2",
      x: round(curX, 2),
      y: round(curY, 2),
      payoff1: round(out.profit1, 2),
      payoff2: round(out.profit2, 2),
    });

    if (delta < 0.05 && i >= 2) break;
  }

  return steps;
}

/** Repeated Game Cartel Stability & Grim Trigger minimum discount factor (Folk Theorem) */
export function computeCartelStability(
  mode: "cournot" | "bertrand",
  params: OligopolyParams
): CartelStabilityAnalysis {
  const all = solveAllRegimes(params);
  const cartel = all.cartel;
  const punishment = mode === "cournot" ? all.cournot : all.bertrand;

  if (mode === "cournot") {
    const dQ1 = cournotBR1(cartel.q2, params);
    const dQ2 = cournotBR2(cartel.q1, params);
    const dOut1 = evaluateQuantityProfile(dQ1, cartel.q2, params, "cournot", "Defect P1");
    const dOut2 = evaluateQuantityProfile(cartel.q1, dQ2, params, "cournot", "Defect P2");

    const calcDelta = (pDefect: number, pCartel: number, pPunish: number) => {
      const denom = pDefect - pPunish;
      if (denom <= EPS) return null;
      return Math.max(0, Math.min(1, (pDefect - pCartel) / denom));
    };

    const delta1 = calcDelta(dOut1.profit1, cartel.profit1, punishment.profit1);
    const delta2 = calcDelta(dOut2.profit2, cartel.profit2, punishment.profit2);
    const binding =
      delta1 !== null && delta2 !== null
        ? Math.max(delta1, delta2)
        : delta1 ?? delta2;

    return {
      cartelQ1: cartel.q1,
      cartelQ2: cartel.q2,
      cartelP1: cartel.p1,
      cartelP2: cartel.p2,
      cartelProfit1: cartel.profit1,
      cartelProfit2: cartel.profit2,
      defectStrategy1: dQ1,
      defectStrategy2: dQ2,
      defectProfit1: dOut1.profit1,
      defectProfit2: dOut2.profit2,
      punishmentProfit1: punishment.profit1,
      punishmentProfit2: punishment.profit2,
      minDiscountFactor1: delta1,
      minDiscountFactor2: delta2,
      bindingDiscountFactor: binding,
    };
  }

  // Bertrand defection
  const undercut1 =
    params.substitutability >= 0.9999
      ? Math.max(params.marginalCost1, cartel.p2 - 0.1)
      : bertrandBR1(cartel.p2, params);
  const undercut2 =
    params.substitutability >= 0.9999
      ? Math.max(params.marginalCost2, cartel.p1 - 0.1)
      : bertrandBR2(cartel.p1, params);

  const dOut1 = evaluatePriceProfile(undercut1, cartel.p2, params);
  const dOut2 = evaluatePriceProfile(cartel.p1, undercut2, params);

  const calcDelta = (pDefect: number, pCartel: number, pPunish: number) => {
    const denom = pDefect - pPunish;
    if (denom <= EPS) return null;
    return Math.max(0, Math.min(1, (pDefect - pCartel) / denom));
  };

  const delta1 = calcDelta(dOut1.profit1, cartel.profit1, punishment.profit1);
  const delta2 = calcDelta(dOut2.profit2, cartel.profit2, punishment.profit2);
  const binding =
    delta1 !== null && delta2 !== null
      ? Math.max(delta1, delta2)
      : delta1 ?? delta2;

  return {
    cartelQ1: cartel.q1,
    cartelQ2: cartel.q2,
    cartelP1: cartel.p1,
    cartelP2: cartel.p2,
    cartelProfit1: cartel.profit1,
    cartelProfit2: cartel.profit2,
    defectStrategy1: undercut1,
    defectStrategy2: undercut2,
    defectProfit1: dOut1.profit1,
    defectProfit2: dOut2.profit2,
    punishmentProfit1: punishment.profit1,
    punishmentProfit2: punishment.profit2,
    minDiscountFactor1: delta1,
    minDiscountFactor2: delta2,
    bindingDiscountFactor: binding,
  };
}

/** Symmetric N-Firm Homogeneous Cournot convergence from N=1 (Monopoly) to maxN */
export function computeNFirmCournotSeries(
  params: OligopolyParams,
  maxN = 20
): NFirmConvergenceRow[] {
  const { demandInterceptA: a, demandSlopeB: b, marginalCost1: c1, marginalCost2: c2, fixedCost1: f1, fixedCost2: f2 } = params;
  const cAvg = (c1 + c2) / 2;
  const fAvg = (f1 + f2) / 2;
  const maxWelfare = Math.max(0, ((a - cAvg) * (a - cAvg)) / (2 * b));

  const rows: NFirmConvergenceRow[] = [];
  for (let n = 1; n <= maxN; n++) {
    const qPerFirm = Math.max(0, (a - cAvg) / (b * (n + 1)));
    const totalQ = n * qPerFirm;
    const price = Math.max(cAvg, a - b * totalQ);
    const psTotal = (price - cAvg) * totalQ;
    const profitPerFirm = (price - cAvg) * qPerFirm - fAvg;
    const totalProfit = profitPerFirm * n;
    const consumerSurplus = 0.5 * b * totalQ * totalQ;
    const deadweightLoss = Math.max(0, maxWelfare - (consumerSurplus + psTotal));
    const lernerIndex = price > EPS ? (price - cAvg) / price : 0;
    const hhi = 10000 / n;

    rows.push({
      n,
      qPerFirm: round(qPerFirm, 2),
      totalQ: round(totalQ, 2),
      price: round(price, 2),
      profitPerFirm: round(profitPerFirm, 1),
      totalProfit: round(totalProfit, 1),
      consumerSurplus: round(consumerSurplus, 1),
      deadweightLoss: round(deadweightLoss, 1),
      lernerIndex: round(lernerIndex, 3),
      hhi: round(hhi, 0),
    });
  }
  return rows;
}

/** Build a live 2x2 Prisoner's Dilemma matrix directly from current Oligopoly parameters */
export function buildLiveOligopolyMatrix(
  mode: "cournot" | "bertrand",
  params: OligopolyParams
): NormalFormMatrix {
  const stability = computeCartelStability(mode, params);
  const all = solveAllRegimes(params);

  let suckerP1 = 0;
  let suckerP2 = 0;
  if (mode === "cournot") {
    const s1 = evaluateQuantityProfile(stability.cartelQ1, stability.defectStrategy2, params, "cournot", "Sucker 1");
    const s2 = evaluateQuantityProfile(stability.defectStrategy1, stability.cartelQ2, params, "cournot", "Sucker 2");
    suckerP1 = s1.profit1;
    suckerP2 = s2.profit2;
  } else {
    const s1 = evaluatePriceProfile(stability.cartelP1, stability.defectStrategy2, params);
    const s2 = evaluatePriceProfile(stability.defectStrategy1, stability.cartelP2, params);
    suckerP1 = s1.profit1;
    suckerP2 = s2.profit2;
  }

  const punish = mode === "cournot" ? all.cournot : all.bertrand;
  return {
    id: `live_${mode}`,
    title: mode === "cournot" ? "Dilema Kuota Kartel (Live Cournot)" : "Perang Harga Kartel (Live Bertrand)",
    subtitle:
      mode === "cournot"
        ? "Payoff dihitung langsung dari parameter kurva permintaan & biaya marjinal aktif."
        : "Menunjukkan mengapa kesepakatan harga tinggi rentan mengalami pemangkasan harga (undercutting).",
    p1Name: "Perusahaan 1",
    p2Name: "Perusahaan 2",
    p1Strategies: mode === "cournot" ? ["Patuh Kuota", "Ekspansi (Defeksi)"] : ["Jaga Harga Tinggi", "Pangkas Harga"],
    p2Strategies: mode === "cournot" ? ["Patuh Kuota", "Ekspansi (Defeksi)"] : ["Jaga Harga Tinggi", "Pangkas Harga"],
    payoffs: [
      [
        [round(stability.cartelProfit1, 0), round(stability.cartelProfit2, 0)],
        [round(suckerP1, 0), round(stability.defectProfit2, 0)],
      ],
      [
        [round(stability.defectProfit1, 0), round(suckerP2, 0)],
        [round(punish.profit1, 0), round(punish.profit2, 0)],
      ],
    ],
  };
}

export const CLASSIC_NORMAL_FORM_GAMES: NormalFormMatrix[] = [
  {
    id: "prisoners_dilemma",
    title: "Dilema Iklan & R&D",
    subtitle: "Kedua perusahaan lebih untung bila menahan belanja iklan, tetapi beriklan adalah strategi dominan.",
    p1Name: "Perusahaan A",
    p2Name: "Perusahaan B",
    p1Strategies: ["Iklan Moderat", "Iklan Agresif"],
    p2Strategies: ["Iklan Moderat", "Iklan Agresif"],
    payoffs: [
      [
        [50, 50],
        [15, 75],
      ],
      [
        [75, 15],
        [30, 30],
      ],
    ],
  },
  {
    id: "chicken_entry",
    title: "Game of Chicken (Perang Kapasitas)",
    subtitle: "Dua ekuilibrium Nash murni asimetris dan satu ekuilibrium campuran. Siapa yang mengalah?",
    p1Name: "Petahana",
    p2Name: "Penantang",
    p1Strategies: ["Tahan Kapasitas", "Ekspansi Keras"],
    p2Strategies: ["Tahan Kapasitas", "Ekspansi Keras"],
    payoffs: [
      [
        [40, 40],
        [20, 65],
      ],
      [
        [65, 20],
        [-25, -25],
      ],
    ],
  },
  {
    id: "stag_hunt",
    title: "Koordinasi Standar Teknologi (Stag Hunt)",
    subtitle: "Dua ekuilibrium Nash murni: satu efisien-risiko (Payoff-Dominant) dan satu aman (Risk-Dominant).",
    p1Name: "Produsen 1",
    p2Name: "Produsen 2",
    p1Strategies: ["Standar Terbuka", "Standar Tertutup"],
    p2Strategies: ["Standar Terbuka", "Standar Tertutup"],
    payoffs: [
      [
        [80, 80],
        [0, 50],
      ],
      [
        [50, 0],
        [45, 45],
      ],
    ],
  },
  {
    id: "matching_pennies",
    title: "Inspeksi Kartel (Mixed-Strategy Only)",
    subtitle: "Tidak memiliki Ekuilibrium Nash murni. Regulator dan kartel harus mengacak strategi secara optimal.",
    p1Name: "Regulator (KPPU)",
    p2Name: "Pelaku Kartel",
    p1Strategies: ["Audit Sektor A", "Audit Sektor B"],
    p2Strategies: ["Kolusi di A", "Kolusi di B"],
    payoffs: [
      [
        [60, -60],
        [-20, 20],
      ],
      [
        [-30, 30],
        [50, -50],
      ],
    ],
  },
];

/** Exact 2x2 Normal-Form Game Solver */
export function solveNormalFormGame(matrix: NormalFormMatrix): NormalFormSolution {
  const pay = matrix.payoffs;
  const p1BestResponses: Array<{ row: number; col: number }> = [];
  const p2BestResponses: Array<{ row: number; col: number }> = [];

  for (let col = 0; col < 2; col++) {
    const a = pay[0][col][0];
    const b = pay[1][col][0];
    if (a >= b - EPS) p1BestResponses.push({ row: 0, col });
    if (b >= a - EPS) p1BestResponses.push({ row: 1, col });
  }

  for (let row = 0; row < 2; row++) {
    const a = pay[row][0][1];
    const b = pay[row][1][1];
    if (a >= b - EPS) p2BestResponses.push({ row, col: 0 });
    if (b >= a - EPS) p2BestResponses.push({ row, col: 1 });
  }

  const pureNashEquilibria = p1BestResponses.filter((br1) =>
    p2BestResponses.some((br2) => br2.row === br1.row && br2.col === br1.col)
  );

  // Pareto optimality check across all 4 cells
  const paretoOptimalCells: Array<{ row: number; col: number }> = [];
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 2; c++) {
      const [u1, u2] = pay[r][c];
      let dominated = false;
      for (let rr = 0; rr < 2; rr++) {
        for (let cc = 0; cc < 2; cc++) {
          if (rr === r && cc === c) continue;
          const [v1, v2] = pay[rr][cc];
          if (v1 >= u1 - EPS && v2 >= u2 - EPS && (v1 > u1 + EPS || v2 > u2 + EPS)) {
            dominated = true;
          }
        }
      }
      if (!dominated) paretoOptimalCells.push({ row: r, col: c });
    }
  }

  // Dominant strategies
  const checkP1Dom = (s: 0 | 1): "strict" | "weak" | null => {
    const o = 1 - s;
    const d0 = pay[s][0][0] - pay[o][0][0];
    const d1 = pay[s][1][0] - pay[o][1][0];
    if (d0 > EPS && d1 > EPS) return "strict";
    if (d0 >= -EPS && d1 >= -EPS && (d0 > EPS || d1 > EPS)) return "weak";
    return null;
  };
  const checkP2Dom = (s: 0 | 1): "strict" | "weak" | null => {
    const o = 1 - s;
    const d0 = pay[0][s][1] - pay[0][o][1];
    const d1 = pay[1][s][1] - pay[1][o][1];
    if (d0 > EPS && d1 > EPS) return "strict";
    if (d0 >= -EPS && d1 >= -EPS && (d0 > EPS || d1 > EPS)) return "weak";
    return null;
  };

  const p1Dom0 = checkP1Dom(0);
  const p1Dom1 = checkP1Dom(1);
  const p1Dominant = p1Dom0
    ? { index: 0, type: p1Dom0 }
    : p1Dom1
    ? { index: 1, type: p1Dom1 }
    : null;

  const p2Dom0 = checkP2Dom(0);
  const p2Dom1 = checkP2Dom(1);
  const p2Dominant = p2Dom0
    ? { index: 0, type: p2Dom0 }
    : p2Dom1
    ? { index: 1, type: p2Dom1 }
    : null;

  // IESDS steps log
  const iesdsSteps: string[] = [];
  if (p1Dominant?.type === "strict") {
    iesdsSteps.push(
      `Langkah 1: ${matrix.p1Name} mengeliminasi strategi terdominasi "${matrix.p1Strategies[1 - p1Dominant.index]}" karena selalu kalah dari "${matrix.p1Strategies[p1Dominant.index]}".`
    );
    const keepR = p1Dominant.index;
    const c0 = pay[keepR][0][1];
    const c1 = pay[keepR][1][1];
    if (c0 !== c1) {
      const winnerC = c0 > c1 ? 0 : 1;
      iesdsSteps.push(
        `Langkah 2: Mengingat ${matrix.p1Name} memilih "${matrix.p1Strategies[keepR]}", ${matrix.p2Name} mengeliminasi "${matrix.p2Strategies[1 - winnerC]}" dan memilih "${matrix.p2Strategies[winnerC]}".`
      );
    }
  } else if (p2Dominant?.type === "strict") {
    iesdsSteps.push(
      `Langkah 1: ${matrix.p2Name} mengeliminasi strategi terdominasi "${matrix.p2Strategies[1 - p2Dominant.index]}" karena selalu kalah dari "${matrix.p2Strategies[p2Dominant.index]}".`
    );
    const keepC = p2Dominant.index;
    const r0 = pay[0][keepC][0];
    const r1 = pay[1][keepC][0];
    if (r0 !== r1) {
      const winnerR = r0 > r1 ? 0 : 1;
      iesdsSteps.push(
        `Langkah 2: Mengingat ${matrix.p2Name} memilih "${matrix.p2Strategies[keepC]}", ${matrix.p1Name} mengeliminasi "${matrix.p1Strategies[1 - winnerR]}" dan memilih "${matrix.p1Strategies[winnerR]}".`
      );
    }
  } else {
    iesdsSteps.push("Tidak ada strategi yang terdominasi secara ketat (strictly dominated); gunakan interseksi Best Response atau probabilitas campuran (Mixed Nash).");
  }

  // Mixed-strategy Nash equilibrium
  // P1 chooses p to make P2 indifferent: p*pay[0][0][1] + (1-p)*pay[1][0][1] = p*pay[0][1][1] + (1-p)*pay[1][1][1]
  const u11 = pay[0][0][0], u12 = pay[0][1][0], u21 = pay[1][0][0], u22 = pay[1][1][0];
  const v11 = pay[0][0][1], v12 = pay[0][1][1], v21 = pay[1][0][1], v22 = pay[1][1][1];

  const denomP = v11 - v12 - v21 + v22;
  const denomQ = u11 - u12 - u21 + u22;

  let mixedNash: NormalFormSolution["mixedNash"] = {
    exists: false,
    isDegenerate: true,
    pRow0: 0,
    qCol0: 0,
    expectedP1: 0,
    expectedP2: 0,
    explanation: "Tidak terdapat ekuilibrium campuran interior karena salah satu pemain memiliki strategi dominan.",
  };

  if (Math.abs(denomP) > EPS && Math.abs(denomQ) > EPS) {
    const pStar = (v22 - v21) / denomP;
    const qStar = (u22 - u12) / denomQ;
    if (pStar > EPS && pStar < 1 - EPS && qStar > EPS && qStar < 1 - EPS) {
      const expectedP1 = pStar * (qStar * u11 + (1 - qStar) * u12) + (1 - pStar) * (qStar * u21 + (1 - qStar) * u22);
      const expectedP2 = qStar * (pStar * v11 + (1 - pStar) * v21) + (1 - qStar) * (pStar * v12 + (1 - pStar) * v22);
      mixedNash = {
        exists: true,
        isDegenerate: false,
        pRow0: round(pStar, 3),
        qCol0: round(qStar, 3),
        expectedP1: round(expectedP1, 2),
        expectedP2: round(expectedP2, 2),
        explanation: `${matrix.p1Name} memainkan "${matrix.p1Strategies[0]}" dengan probabilitas ${(pStar * 100).toFixed(1)}% agar ${matrix.p2Name} indiferen; ${matrix.p2Name} memainkan "${matrix.p2Strategies[0]}" dengan probabilitas ${(qStar * 100).toFixed(1)}%.`,
      };
    }
  }

  // Prisoner's dilemma signature: single pure NE that is NOT Pareto optimal while another cell strictly Pareto-dominates it
  const isPrisonersDilemma =
    pureNashEquilibria.length === 1 &&
    !paretoOptimalCells.some(
      (pc) => pc.row === pureNashEquilibria[0].row && pc.col === pureNashEquilibria[0].col
    );

  return {
    p1BestResponses,
    p2BestResponses,
    pureNashEquilibria,
    paretoOptimalCells,
    p1Dominant,
    p2Dominant,
    mixedNash,
    iesdsSteps,
    isPrisonersDilemma,
  };
}

export interface OligopolyPreset {
  id: string;
  label: string;
  shortDesc: string;
  recommendedMode: "cournot" | "bertrand";
  params: OligopolyParams;
}

export const OLIGOPOLY_PRESETS: OligopolyPreset[] = [
  {
    id: "symmetric_cournot",
    label: "Duopoli Simetris Klasik",
    shortDesc: "Barang homogen, biaya identik (a=100, b=1, c₁=c₂=20)",
    recommendedMode: "cournot",
    params: {
      demandInterceptA: 100,
      demandSlopeB: 1.0,
      marginalCost1: 20,
      marginalCost2: 20,
      fixedCost1: 0,
      fixedCost2: 0,
      substitutability: 1.0,
      firmCountN: 2,
    },
  },
  {
    id: "bertrand_paradox",
    label: "Paradoks Bertrand (Perang Harga)",
    shortDesc: "Homogen, persaingan harga memaksa P = MC dan laba nol",
    recommendedMode: "bertrand",
    params: {
      demandInterceptA: 120,
      demandSlopeB: 1.0,
      marginalCost1: 30,
      marginalCost2: 30,
      fixedCost1: 0,
      fixedCost2: 0,
      substitutability: 1.0,
      firmCountN: 2,
    },
  },
  {
    id: "cost_asymmetry",
    label: "Asimetri Biaya (Inovator vs Petahana)",
    shortDesc: "Perusahaan 1 unggul efisiensi (c₁=15 vs c₂=38)",
    recommendedMode: "cournot",
    params: {
      demandInterceptA: 120,
      demandSlopeB: 1.0,
      marginalCost1: 15,
      marginalCost2: 38,
      fixedCost1: 120,
      fixedCost2: 80,
      substitutability: 1.0,
      firmCountN: 2,
    },
  },
  {
    id: "differentiated_tech",
    label: "Diferensiasi Produk (Tech / Aviasi)",
    shortDesc: "Substitusi tidak sempurna (γ=0.60), margin Bertrand tetap positif",
    recommendedMode: "bertrand",
    params: {
      demandInterceptA: 120,
      demandSlopeB: 1.0,
      marginalCost1: 25,
      marginalCost2: 30,
      fixedCost1: 150,
      fixedCost2: 150,
      substitutability: 0.6,
      firmCountN: 2,
    },
  },
  {
    id: "opec_cartel",
    label: "Kartel Energi OPEC+",
    shortDesc: "Permintaan inelastis (b=1.2) dan margin monopoli tinggi",
    recommendedMode: "cournot",
    params: {
      demandInterceptA: 140,
      demandSlopeB: 1.2,
      marginalCost1: 18,
      marginalCost2: 26,
      fixedCost1: 200,
      fixedCost2: 200,
      substitutability: 1.0,
      firmCountN: 4,
    },
  },
];
