export interface MoneyMultiplierParams {
  baseMoneyTrilIdr: number; // 800 - 2400 T Rp (M0 awal)
  omoInjectionTrilIdr: number; // -400 - +400 T Rp (+ pembelian SBN / - penerbitan SRBI)
  requiredReservePct: number; // 1 - 20 % (GWM Giro Rupiah r)
  timeDepositReservePct: number; // 0 - 15 % (GWM Tabungan & Deposito r_t)
  currencyDrainPct: number; // 5 - 60 % (rasio uang kartal c = C/D)
  excessReservePct: number; // 0 - 35 % (rasio cadangan berlebih e = ER/D)
  timeDepositRatioPct: number; // 20 - 250 % (rasio simpanan berjangka t = T/D)
  policyRatePct: number; // 1.0 - 12.0 % (BI-Rate)
  moneyDemandShiftPct: number; // -30 - +30 % (pergeseran permintaan uang Md)
}

export interface CreditRoundRow {
  round: number;
  label: string;
  newDepositTrilIdr: number;
  currencyLeakTrilIdr: number;
  requiredReserveTrilIdr: number;
  excessReserveTrilIdr: number;
  newLoanTrilIdr: number;
  cumulativeDepositTrilIdr: number;
  cumulativeM1TrilIdr: number;
}

export interface TAccountLine {
  item: string;
  amountTrilIdr: number;
  sharePct: number;
}

export interface BalanceSheetSummary {
  centralBankAssets: TAccountLine[];
  centralBankLiabilities: TAccountLine[];
  centralBankTotalTrilIdr: number;
  commercialAssets: TAccountLine[];
  commercialLiabilities: TAccountLine[];
  commercialTotalTrilIdr: number;
}

export interface MoneyMarketPoint {
  mTrilIdr: number;
  demandRatePct: number;
  baseDemandRatePct: number;
}

export interface MoneyMultiplierResult {
  params: MoneyMultiplierParams;
  effectiveM0TrilIdr: number;
  baselineM0TrilIdr: number;
  m1Multiplier: number; // Textbook M1 multiplier: (1 + c) / (c + r + e)
  m2Multiplier: number; // Broad money multiplier: (1 + c + t) / (c + r + e + r_t * t)
  demandDepositsTrilIdr: number; // D
  currencyTrilIdr: number; // C
  timeDepositsTrilIdr: number; // T
  requiredReservesTrilIdr: number; // R_req_D + R_req_T
  excessReservesTrilIdr: number; // R_exc
  totalLoansTrilIdr: number; // D + T - total reserves
  m1TrilIdr: number; // C + D (consistent with M2 balance sheet)
  m2TrilIdr: number; // C + D + T
  textbookM1TrilIdr: number; // m1Multiplier * M0
  deltaM1FromOmoTrilIdr: number;
  deltaM2FromOmoTrilIdr: number;
  interbankRatePct: number; // PUAB / IndONIA bounded by BI corridor
  unconstrainedRatePct: number;
  corridorFloorPct: number; // Deposit facility
  corridorCeilingPct: number; // Lending facility
  policyStance: "Ekspansif" | "Netral" | "Kontraktif";
  isLiquidityTrap: boolean;
  roundSeedTrilIdr: number;
  roundSeedLabel: string;
  rounds: CreditRoundRow[];
  roundLimitDepositTrilIdr: number;
  roundLimitM1TrilIdr: number;
  balanceSheet: BalanceSheetSummary;
  moneyMarketCurves: MoneyMarketPoint[];
  moneyMarketMaxX: number;
  summaryText: string;
}

export interface MonetaryCaseStudy {
  id: string;
  shortLabel: string;
  episode: string;
  categoryTag: "Indonesia (BI)" | "Ilustrasi Teori Klasik";
  period: string;
  contextSummary: string;
  structuralLesson: string;
  defaultParams: MoneyMultiplierParams;
}

export interface MonetaryPreset {
  id: string;
  label: string;
  description: string;
  params: MoneyMultiplierParams;
}

export interface ReserveSweepPoint {
  requiredReservePct: number;
  m1Multiplier: number;
  m2Multiplier: number;
  m1TrilIdr: number;
  m2TrilIdr: number;
}

export interface DrainSweepPoint {
  ratioPct: number;
  m1ByCurrencyDrain: number;
  m1ByExcessReserve: number;
}

export interface OmoSweepPoint {
  omoInjectionTrilIdr: number;
  m1TrilIdr: number;
  m2TrilIdr: number;
  interbankRatePct: number;
}

export interface SavedMonetaryScenario {
  id: string;
  name: string;
  caseId: string;
  caseLabel: string;
  params: MoneyMultiplierParams;
  m1Multiplier: number;
  m2Multiplier: number;
  m1TrilIdr: number;
  m2TrilIdr: number;
  interbankRatePct: number;
  policyStance: string;
  createdAt: string;
}

const STORAGE_MONETARY_KEY = "ei_money_multiplier_scenarios_v1";

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

function round2(v: number): number {
  return Math.round(v * 100) / 100;
}

export const DEFAULT_MONEY_PARAMS: MoneyMultiplierParams = {
  baseMoneyTrilIdr: 1550,
  omoInjectionTrilIdr: 0,
  requiredReservePct: 9.0,
  timeDepositReservePct: 3.0,
  currencyDrainPct: 28,
  excessReservePct: 6,
  timeDepositRatioPct: 135,
  policyRatePct: 6.0,
  moneyDemandShiftPct: 0,
};

export const MONETARY_PRESETS: MonetaryPreset[] = [
  {
    id: "normal_bi",
    label: "Normal Bank Indonesia",
    description:
      "Kondisi acuan likuiditas perbankan Indonesia dengan GWM giro 9%, BI-Rate 6,0%, dan cadangan berlebih wajar.",
    params: { ...DEFAULT_MONEY_PARAMS },
  },
  {
    id: "tight_gwm",
    label: "Pengetatan GWM & SRBI",
    description:
      "Kenaikan GWM ke 14% disertai penyerapan likuiditas SRBI Rp 180 T untuk menekan inflasi dan mendorong suku bunga pasar uang naik.",
    params: {
      ...DEFAULT_MONEY_PARAMS,
      omoInjectionTrilIdr: -180,
      requiredReservePct: 14.0,
      excessReservePct: 4,
      policyRatePct: 6.75,
    },
  },
  {
    id: "omo_expansion",
    label: "Ekspansi OMO (Beli SBN)",
    description:
      "Pembelian SBN sebesar Rp 250 T menyuntikkan uang primer, menurunkan suku bunga antarbank, dan memperluas kredit perbankan.",
    params: {
      ...DEFAULT_MONEY_PARAMS,
      omoInjectionTrilIdr: 250,
      requiredReservePct: 5.5,
      excessReservePct: 5,
      policyRatePct: 4.5,
    },
  },
  {
    id: "liquidity_trap",
    label: "Jebakan Likuiditas (ER Tinggi)",
    description:
      "Meski bank sentral menyuntikkan likuiditas dan memangkas bunga ke 1,5%, bank menimbun cadangan berlebih sehingga multiplier anjlok.",
    params: {
      ...DEFAULT_MONEY_PARAMS,
      omoInjectionTrilIdr: 300,
      requiredReservePct: 3.0,
      currencyDrainPct: 35,
      excessReservePct: 32,
      policyRatePct: 1.5,
      moneyDemandShiftPct: -12,
    },
  },
];

export const MONETARY_CASE_STUDIES: MonetaryCaseStudy[] = [
  {
    id: "idn_qe_2020",
    shortLabel: "RI QE & Burden Sharing (2020)",
    episode: "Indonesia — Pelonggaran Kuantitatif & Burden Sharing BI–Kemenkeu",
    categoryTag: "Indonesia (BI)",
    period: "2020–2021",
    contextSummary:
      "Saat pandemi, BI memangkas GWM Rupiah ke kisaran 3,5%, menurunkan suku bunga acuan, dan membeli SBN di pasar perdana/sekunder untuk menjaga likuiditas perbankan dan pemulihan.",
    structuralLesson:
      "Tambahan uang primer besar dapat tertahan sementara di alat likuid perbankan (excess reserves) ketika permintaan kredit sektor riil masih lesu.",
    defaultParams: {
      baseMoneyTrilIdr: 1380,
      omoInjectionTrilIdr: 280,
      requiredReservePct: 3.5,
      timeDepositReservePct: 2.0,
      currencyDrainPct: 30,
      excessReservePct: 18,
      timeDepositRatioPct: 145,
      policyRatePct: 3.5,
      moneyDemandShiftPct: -8,
    },
  },
  {
    id: "idn_gwm_2022",
    shortLabel: "RI Normalisasi GWM 9% (2022)",
    episode: "Indonesia — Normalisasi Bertahap GWM Rupiah 3,5% → 9,0%",
    categoryTag: "Indonesia (BI)",
    period: "2022",
    contextSummary:
      "Seiring pemulihan ekonomi dan tekanan inflasi global, BI menaikkan GWM Rupiah secara bertahap dari 3,5% menjadi 9,0% tanpa mengganggu kelonggaran likuiditas kredit produktif.",
    structuralLesson:
      "Kenaikan GWM memangkas kapasitas penggandaan deposito perbankan secara struktural sehingga menyerap ekses likuiditas secara permanen.",
    defaultParams: {
      baseMoneyTrilIdr: 1580,
      omoInjectionTrilIdr: -60,
      requiredReservePct: 9.0,
      timeDepositReservePct: 3.0,
      currencyDrainPct: 27,
      excessReservePct: 7,
      timeDepositRatioPct: 135,
      policyRatePct: 5.5,
      moneyDemandShiftPct: 5,
    },
  },
  {
    id: "idn_srbi_2024",
    shortLabel: "RI Operasi SRBI (2024)",
    episode: "Indonesia — Penyerapan Likuiditas SRBI & Koridor BI-Rate",
    categoryTag: "Indonesia (BI)",
    period: "2023–2025",
    contextSummary:
      "BI menggunakan instrumen Sekuritas Rupiah Bank Indonesia (SRBI) untuk menyerap likuiditas domestik, menjaga stabilitas nilai tukar, dan mengarahkan suku bunga pasar uang di dalam koridor.",
    structuralLesson:
      "Penjualan instrumen OMO (SRBI) mengurangi basis moneter beredar dan mengangkat suku bunga pasar uang antarbank mendekati batas atas koridor.",
    defaultParams: {
      baseMoneyTrilIdr: 1620,
      omoInjectionTrilIdr: -220,
      requiredReservePct: 9.0,
      timeDepositReservePct: 3.0,
      currencyDrainPct: 26,
      excessReservePct: 5,
      timeDepositRatioPct: 130,
      policyRatePct: 6.25,
      moneyDemandShiftPct: 6,
    },
  },
  {
    id: "cls_ideal_fractional",
    shortLabel: "Klasik Fraksional Ideal",
    episode: "Teori Klasik — Pengganda Cadangan Fraksional Ideal",
    categoryTag: "Ilustrasi Teori Klasik",
    period: "Model Buku Teks",
    contextSummary:
      "Masyarakat menyimpan hampir seluruh dana di rekening bank (kebocoran kartal rendah) dan bank menyalurkan semua dana di luar GWM menjadi kredit produktif.",
    structuralLesson:
      "Dalam kondisi kebocoran minimal, uang primer yang kecil dapat menggandakan uang beredar M1 dan M2 berkali-kali lipat melalui siklus deposito–kredit.",
    defaultParams: {
      baseMoneyTrilIdr: 1200,
      omoInjectionTrilIdr: 100,
      requiredReservePct: 8.0,
      timeDepositReservePct: 2.0,
      currencyDrainPct: 8,
      excessReservePct: 1,
      timeDepositRatioPct: 120,
      policyRatePct: 4.5,
      moneyDemandShiftPct: 0,
    },
  },
  {
    id: "cls_high_drain",
    shortLabel: "Klasik Kebocoran Kartal",
    episode: "Teori Klasik — Kebocoran Uang Kartal Tinggi (Currency Drain)",
    categoryTag: "Ilustrasi Teori Klasik",
    period: "Model Buku Teks",
    contextSummary:
      "Ketika kepercayaan terhadap bank melemah atau masyarakat lebih memilih uang tunai, rasio uang kartal terhadap deposito (c) melonjak tajam.",
    structuralLesson:
      "Uang tunai yang disimpan di luar sistem perbankan memutus siklus penciptaan kredit sehingga menekan multiplier secara drastis.",
    defaultParams: {
      baseMoneyTrilIdr: 1450,
      omoInjectionTrilIdr: 0,
      requiredReservePct: 8.0,
      timeDepositReservePct: 3.0,
      currencyDrainPct: 55,
      excessReservePct: 8,
      timeDepositRatioPct: 90,
      policyRatePct: 6.0,
      moneyDemandShiftPct: -4,
    },
  },
  {
    id: "cls_liquidity_trap",
    shortLabel: "Klasik Jebakan Likuiditas",
    episode: "Teori Klasik — Jebakan Likuiditas & Excess Reserves (Ala 2008)",
    categoryTag: "Ilustrasi Teori Klasik",
    period: "Krisis Global",
    contextSummary:
      "Suku bunga acuan berada dekat nol sementara bank memilih menimbun cadangan berlebih di bank sentral karena ketidakpastian risiko kredit tinggi.",
    structuralLesson:
      "Ekspansi uang primer besar-besaran (M0) gagal mendorong inflasi atau pertumbuhan M1/M2 secara proporsional selama cadangan berlebih mendominasi.",
    defaultParams: {
      baseMoneyTrilIdr: 1900,
      omoInjectionTrilIdr: 350,
      requiredReservePct: 2.5,
      timeDepositReservePct: 0.5,
      currencyDrainPct: 32,
      excessReservePct: 34,
      timeDepositRatioPct: 110,
      policyRatePct: 1.25,
      moneyDemandShiftPct: -15,
    },
  },
];

function computeCore(raw: MoneyMultiplierParams) {
  const p: MoneyMultiplierParams = {
    baseMoneyTrilIdr: clamp(raw.baseMoneyTrilIdr, 800, 2400),
    omoInjectionTrilIdr: clamp(raw.omoInjectionTrilIdr, -400, 400),
    requiredReservePct: clamp(raw.requiredReservePct, 1, 20),
    timeDepositReservePct: clamp(raw.timeDepositReservePct, 0, 15),
    currencyDrainPct: clamp(raw.currencyDrainPct, 5, 60),
    excessReservePct: clamp(raw.excessReservePct, 0, 35),
    timeDepositRatioPct: clamp(raw.timeDepositRatioPct, 20, 250),
    policyRatePct: clamp(raw.policyRatePct, 1.0, 12.0),
    moneyDemandShiftPct: clamp(raw.moneyDemandShiftPct, -30, 30),
  };

  const r = p.requiredReservePct / 100;
  const rT = p.timeDepositReservePct / 100;
  const c = p.currencyDrainPct / 100;
  const e = p.excessReservePct / 100;
  const t = p.timeDepositRatioPct / 100;

  const baseM0 = p.baseMoneyTrilIdr;
  const effM0 = Math.max(100, baseM0 + p.omoInjectionTrilIdr);

  // Textbook multipliers
  const denomM1 = Math.max(0.01, c + r + e);
  const denomM2 = Math.max(0.01, c + r + e + rT * t);
  const m1Mult = (1 + c) / denomM1;
  const m2Mult = (1 + c + t) / denomM2;

  // Balance-sheet consistent stock variables anchored to M0
  const D = effM0 / denomM2;
  const C = c * D;
  const T = t * D;
  const RreqD = r * D;
  const RreqT = rT * T;
  const Rreq = RreqD + RreqT;
  const Rexc = e * D;
  const totalReserves = Rreq + Rexc;
  const totalLoans = Math.max(0, D + T - totalReserves);
  const M1 = C + D;
  const M2 = C + D + T;

  // Baseline before OMO injection for deltas & money market anchor
  const DBase = baseM0 / denomM2;
  const M1Base = (1 + c) * DBase;
  const M2Base = (1 + c + t) * DBase;

  // Money market equilibrium (PUAB / IndONIA within BI ±75 bps corridor)
  const corridorFloor = Math.max(0.5, p.policyRatePct - 0.75);
  const corridorCeiling = p.policyRatePct + 0.75;
  const mDemandShiftFactor = 1 + p.moneyDemandShiftPct / 100;
  const mDemandTargetAtPolicy = M1Base * mDemandShiftFactor;
  // Linear slope so +10% excess money supply pushes rate down ~1.0 percentage point
  const mdSlope = 10.0 / Math.max(500, M1Base);
  const unconstrainedRate = p.policyRatePct - mdSlope * (M1 - mDemandTargetAtPolicy);
  const interbankRate = clamp(unconstrainedRate, corridorFloor, corridorCeiling);

  return {
    p,
    r,
    rT,
    c,
    e,
    t,
    baseM0,
    effM0,
    m1Mult,
    m2Mult,
    D,
    C,
    T,
    Rreq,
    Rexc,
    totalReserves,
    totalLoans,
    M1,
    M2,
    M1Base,
    M2Base,
    corridorFloor,
    corridorCeiling,
    mdSlope,
    mDemandTargetAtPolicy,
    unconstrainedRate,
    interbankRate,
  };
}

export function runMoneyMultiplierSimulation(
  raw: MoneyMultiplierParams
): MoneyMultiplierResult {
  const core = computeCore(raw);
  const { p, r, c, e, effM0, baseM0, m1Mult, m2Mult, D, C, T, Rreq, Rexc, totalReserves, totalLoans, M1, M2, M1Base, M2Base } = core;

  // 10-round deposit & credit creation ledger
  // Exact geometric convergence: sum(D_i) = B0 / (c + r + e), sum(M1_i) = m1Mult * B0
  const seed = Math.abs(p.omoInjectionTrilIdr) >= 10 ? Math.abs(p.omoInjectionTrilIdr) : 100;
  const seedLabel =
    Math.abs(p.omoInjectionTrilIdr) >= 10
      ? p.omoInjectionTrilIdr > 0
        ? `Suntikan OMO Rp ${round1(seed)} T`
        : `Dampak Serapan OMO Rp ${round1(seed)} T`
      : "Ilustrasi Gelombang Awal Rp 100,0 T";

  const rounds: CreditRoundRow[] = [];
  let incomingCash = seed;
  let cumDep = 0;
  let cumM1 = 0;

  for (let i = 1; i <= 10; i++) {
    const newDeposit = incomingCash / (1 + c);
    const currencyLeak = newDeposit * c;
    const reqRes = newDeposit * r;
    const excRes = newDeposit * e;
    const newLoan = Math.max(0, newDeposit * (1 - r - e));
    cumDep += newDeposit;
    cumM1 += newDeposit + currencyLeak;
    rounds.push({
      round: i,
      label: `Putaran ${i}`,
      newDepositTrilIdr: round2(newDeposit),
      currencyLeakTrilIdr: round2(currencyLeak),
      requiredReserveTrilIdr: round2(reqRes),
      excessReserveTrilIdr: round2(excRes),
      newLoanTrilIdr: round2(newLoan),
      cumulativeDepositTrilIdr: round1(cumDep),
      cumulativeM1TrilIdr: round1(cumM1),
    });
    incomingCash = newLoan;
  }

  const roundLimitDeposit = seed / Math.max(0.01, c + r + e);
  const roundLimitM1 = m1Mult * seed;

  // T-Account Balance Sheets (exact equality: assets == liabilities)
  const fxShare = clamp(baseM0 * 0.52, 0, effM0);
  const domesticBonds = Math.max(0, effM0 - fxShare);
  const cbTotal = effM0;
  const commTotal = D + T;

  const balanceSheet: BalanceSheetSummary = {
    centralBankAssets: [
      {
        item: "SBN / Operasi Pasar Terbuka",
        amountTrilIdr: round1(domesticBonds),
        sharePct: round1((domesticBonds / cbTotal) * 100),
      },
      {
        item: "Cadangan Devisa & Aset Lain",
        amountTrilIdr: round1(cbTotal - domesticBonds),
        sharePct: round1(((cbTotal - domesticBonds) / cbTotal) * 100),
      },
    ],
    centralBankLiabilities: [
      {
        item: "Uang Kartal di Masyarakat (C)",
        amountTrilIdr: round1(C),
        sharePct: round1((C / cbTotal) * 100),
      },
      {
        item: "GWM Perbankan (Wajib)",
        amountTrilIdr: round1(Rreq),
        sharePct: round1((Rreq / cbTotal) * 100),
      },
      {
        item: "Cadangan Berlebih Bank (ER)",
        amountTrilIdr: round1(Rexc),
        sharePct: round1((Rexc / cbTotal) * 100),
      },
    ],
    centralBankTotalTrilIdr: round1(cbTotal),
    commercialAssets: [
      {
        item: "Cadangan di Bank Sentral (GWM+ER)",
        amountTrilIdr: round1(totalReserves),
        sharePct: round1((totalReserves / Math.max(1, commTotal)) * 100),
      },
      {
        item: "Kredit & Pembiayaan Sektor Riil",
        amountTrilIdr: round1(totalLoans),
        sharePct: round1((totalLoans / Math.max(1, commTotal)) * 100),
      },
    ],
    commercialLiabilities: [
      {
        item: "Giro / Demand Deposits (D)",
        amountTrilIdr: round1(D),
        sharePct: round1((D / Math.max(1, commTotal)) * 100),
      },
      {
        item: "Tabungan & Deposito (T)",
        amountTrilIdr: round1(T),
        sharePct: round1((T / Math.max(1, commTotal)) * 100),
      },
    ],
    commercialTotalTrilIdr: round1(commTotal),
  };

  // Money Market Curve points
  const mMin = Math.max(400, Math.floor((Math.min(M1, M1Base) * 0.65) / 100) * 100);
  const mMax = Math.ceil((Math.max(M1, M1Base) * 1.35) / 100) * 100;
  const steps = 28;
  const moneyMarketCurves: MoneyMarketPoint[] = Array.from({ length: steps + 1 }, (_, idx) => {
    const mVal = round1(mMin + ((mMax - mMin) * idx) / steps);
    const mdActive = clamp(
      p.policyRatePct - core.mdSlope * (mVal - core.mDemandTargetAtPolicy),
      0.25,
      14
    );
    const mdBase = clamp(p.policyRatePct - core.mdSlope * (mVal - M1Base), 0.25, 14);
    return {
      mTrilIdr: mVal,
      demandRatePct: round2(mdActive),
      baseDemandRatePct: round2(mdBase),
    };
  });

  const isLiquidityTrap =
    m1Mult < 1.8 || (p.excessReservePct >= 22 && p.policyRatePct <= 2.5);

  let policyStance: "Ekspansif" | "Netral" | "Kontraktif";
  if (p.omoInjectionTrilIdr >= 50 || (p.requiredReservePct <= 6.5 && p.omoInjectionTrilIdr >= 0)) {
    policyStance = "Ekspansif";
  } else if (p.omoInjectionTrilIdr <= -50 || p.requiredReservePct >= 11.5) {
    policyStance = "Kontraktif";
  } else {
    policyStance = "Netral";
  }

  const summaryText =
    `Dengan uang primer M0 sebesar Rp ${round1(effM0)} T (OMO ${p.omoInjectionTrilIdr >= 0 ? "+" : ""}${round1(p.omoInjectionTrilIdr)} T), multiplier M1 mencapai ${round2(m1Mult)}× dan multiplier M2 ${round2(m2Mult)}× sehingga membentuk uang beredar M1 Rp ${round1(M1)} T dan M2 Rp ${round1(M2)} T. Suku bunga pasar uang berada pada ${round2(core.interbankRate)}% dalam koridor ${round2(core.corridorFloor)}%–${round2(core.corridorCeiling)}%.` +
    (isLiquidityTrap
      ? " Peringatan: efektivitas multiplier tertekan akibat kebocoran kartal atau penimbunan cadangan berlebih (jebakan likuiditas)."
      : "");

  return {
    params: p,
    effectiveM0TrilIdr: round1(effM0),
    baselineM0TrilIdr: round1(baseM0),
    m1Multiplier: round2(m1Mult),
    m2Multiplier: round2(m2Mult),
    demandDepositsTrilIdr: round1(D),
    currencyTrilIdr: round1(C),
    timeDepositsTrilIdr: round1(T),
    requiredReservesTrilIdr: round1(Rreq),
    excessReservesTrilIdr: round1(Rexc),
    totalLoansTrilIdr: round1(totalLoans),
    m1TrilIdr: round1(M1),
    m2TrilIdr: round1(M2),
    textbookM1TrilIdr: round1(m1Mult * effM0),
    deltaM1FromOmoTrilIdr: round1(M1 - M1Base),
    deltaM2FromOmoTrilIdr: round1(M2 - M2Base),
    interbankRatePct: round2(core.interbankRate),
    unconstrainedRatePct: round2(core.unconstrainedRate),
    corridorFloorPct: round2(core.corridorFloor),
    corridorCeilingPct: round2(core.corridorCeiling),
    policyStance,
    isLiquidityTrap,
    roundSeedTrilIdr: round1(seed),
    roundSeedLabel: seedLabel,
    rounds,
    roundLimitDepositTrilIdr: round1(roundLimitDeposit),
    roundLimitM1TrilIdr: round1(roundLimitM1),
    balanceSheet,
    moneyMarketCurves,
    moneyMarketMaxX: mMax,
    summaryText,
  };
}

export function buildReserveSweep(
  baseParams: MoneyMultiplierParams
): ReserveSweepPoint[] {
  const gwms = [1, 3, 5, 7, 9, 11, 13, 15, 18, 20];
  return gwms.map((gwm) => {
    const sim = runMoneyMultiplierSimulation({
      ...baseParams,
      requiredReservePct: gwm,
    });
    return {
      requiredReservePct: gwm,
      m1Multiplier: sim.m1Multiplier,
      m2Multiplier: sim.m2Multiplier,
      m1TrilIdr: sim.m1TrilIdr,
      m2TrilIdr: sim.m2TrilIdr,
    };
  });
}

export function buildDrainSweep(
  baseParams: MoneyMultiplierParams
): DrainSweepPoint[] {
  const levels = [5, 10, 15, 20, 25, 30, 35, 45, 55];
  return levels.map((val) => {
    const byC = runMoneyMultiplierSimulation({
      ...baseParams,
      currencyDrainPct: val,
    });
    const byE = runMoneyMultiplierSimulation({
      ...baseParams,
      excessReservePct: Math.min(35, val),
    });
    return {
      ratioPct: val,
      m1ByCurrencyDrain: byC.m1Multiplier,
      m1ByExcessReserve: byE.m1Multiplier,
    };
  });
}

export function buildOmoSweep(
  baseParams: MoneyMultiplierParams
): OmoSweepPoint[] {
  const omos = [-400, -300, -200, -100, 0, 100, 200, 300, 400];
  return omos.map((omo) => {
    const sim = runMoneyMultiplierSimulation({
      ...baseParams,
      omoInjectionTrilIdr: omo,
    });
    return {
      omoInjectionTrilIdr: omo,
      m1TrilIdr: sim.m1TrilIdr,
      m2TrilIdr: sim.m2TrilIdr,
      interbankRatePct: sim.interbankRatePct,
    };
  });
}

export function loadSavedMonetaryScenarios(): SavedMonetaryScenario[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_MONETARY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveMonetaryScenario(
  name: string,
  activeCase: MonetaryCaseStudy,
  params: MoneyMultiplierParams,
  result: MoneyMultiplierResult
): SavedMonetaryScenario[] {
  const existing = loadSavedMonetaryScenarios();
  const nextItem: SavedMonetaryScenario = {
    id: `mon_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name,
    caseId: activeCase.id,
    caseLabel: activeCase.shortLabel,
    params: { ...params },
    m1Multiplier: result.m1Multiplier,
    m2Multiplier: result.m2Multiplier,
    m1TrilIdr: result.m1TrilIdr,
    m2TrilIdr: result.m2TrilIdr,
    interbankRatePct: result.interbankRatePct,
    policyStance: result.policyStance,
    createdAt: new Date().toISOString(),
  };
  const updated = [nextItem, ...existing].slice(0, 6);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_MONETARY_KEY, JSON.stringify(updated));
    } catch {
      // ignore storage errors
    }
  }
  return updated;
}

export function deleteMonetaryScenario(id: string): SavedMonetaryScenario[] {
  const next = loadSavedMonetaryScenarios().filter((s) => s.id !== id);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_MONETARY_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }
  return next;
}

export function clearMonetaryScenarios(): SavedMonetaryScenario[] {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(STORAGE_MONETARY_KEY);
    } catch {
      // ignore storage errors
    }
  }
  return [];
}

// ============================================================================
// RATIONAL EXPECTATIONS PHILLIPS CURVE EXTENSION
// ============================================================================

export type PhillipsExpectationMode =
  | "rational_anticipated"
  | "rational_surprise"
  | "adaptive";

export interface RationalPhillipsParams {
  expectationMode: PhillipsExpectationMode;
  naturalUnemploymentPct: number; // u* (NAIRU), %
  initialInflationPct: number; // pi_0, %
  monetaryImpulsePct: number; // delta target inflation from monetary shock, % pts
  syncWithOmo: boolean; // derive monetary impulse from active MoneyMultiplierParams OMO stance
  credibilityPct: number; // theta (0..100%), applies to anticipated policy credibility
  phillipsSlope: number; // alpha (0.4..2.0), SRPC slope magnitude
  adaptiveSpeedPct: number; // lambda (20..85%), adaptive learning weight
  supplyShockPct: number; // epsilon_1 (-3..+3%), temporary cost-push shock at t=1
}

export interface PhillipsTrajectoryPoint {
  period: number; // t = 0..8
  label: string;
  expectedInflationPct: number;
  actualInflationPct: number;
  unemploymentPct: number;
  unemploymentGapPct: number; // u_t - u*
  supplyShockPct: number;
}

export interface PhillipsCurvePoint {
  unemploymentPct: number;
  srpcInitialPct: number;
  srpcShortRunPct: number;
  srpcLongRunPct: number;
}

export interface PhillipsRegimeBenchmark {
  mode: PhillipsExpectationMode;
  label: string;
  shortRunInflationPct: number;
  shortRunUnemploymentPct: number;
  shortRunDeltaUPct: number;
  longRunInflationPct: number;
  longRunUnemploymentPct: number;
  cumulativeUnemploymentGapAbsPct: number;
  sacrificeOrGainRatio: number;
}

export interface PhillipsPreset {
  id: string;
  label: string;
  description: string;
  params: RationalPhillipsParams;
}

export interface RationalPhillipsResult {
  effectiveImpulsePct: number;
  omoImpliedImpulsePct: number;
  targetInflationPct: number;
  nairuPct: number;
  shortRunInflationPct: number;
  shortRunUnemploymentPct: number;
  shortRunDeltaInflationPct: number;
  shortRunDeltaUnemploymentPct: number;
  longRunInflationPct: number;
  longRunUnemploymentPct: number;
  cumulativeUnemploymentGapAbsPct: number;
  sacrificeOrGainRatio: number;
  isDisinflation: boolean;
  isPolicyIneffective: boolean;
  trajectory: PhillipsTrajectoryPoint[];
  curves: PhillipsCurvePoint[];
  regimeComparison: PhillipsRegimeBenchmark[];
  theoreticalVerdict: string;
  policyImplication: string;
}

export const DEFAULT_RATIONAL_PHILLIPS_PARAMS: RationalPhillipsParams = {
  expectationMode: "rational_anticipated",
  naturalUnemploymentPct: 5.2,
  initialInflationPct: 3.0,
  monetaryImpulsePct: 2.5,
  syncWithOmo: true,
  credibilityPct: 100,
  phillipsSlope: 1.1,
  adaptiveSpeedPct: 45,
  supplyShockPct: 0.0,
};

export const RATIONAL_PHILLIPS_PRESETS: PhillipsPreset[] = [
  {
    id: "lucas_anticipated",
    label: "Antisipasi Kredibel (Lucas)",
    description:
      "Ekspansi moneter diumumkan penuh & kredibel (θ=100%): ekspektasi langsung melompat, u tetap di u*.",
    params: {
      expectationMode: "rational_anticipated",
      naturalUnemploymentPct: 5.2,
      initialInflationPct: 3.0,
      monetaryImpulsePct: 2.8,
      syncWithOmo: true,
      credibilityPct: 100,
      phillipsSlope: 1.1,
      adaptiveSpeedPct: 45,
      supplyShockPct: 0.0,
    },
  },
  {
    id: "omo_surprise",
    label: "Kejutan OMO Tak Terduga",
    description:
      "Ekspansi OMO mengejutkan publik pada t=1 (u turun sementara), lalu terkoreksi ke u* pada t≥2.",
    params: {
      expectationMode: "rational_surprise",
      naturalUnemploymentPct: 5.2,
      initialInflationPct: 3.0,
      monetaryImpulsePct: 3.0,
      syncWithOmo: true,
      credibilityPct: 100,
      phillipsSlope: 1.1,
      adaptiveSpeedPct: 45,
      supplyShockPct: 0.0,
    },
  },
  {
    id: "credible_disinflation",
    label: "Disinflasi Kredibel BI",
    description:
      "Pengetatan moneter -2,5% yang kredibel memangkaskan inflasi hampir tanpa lonjakan pengangguran.",
    params: {
      expectationMode: "rational_anticipated",
      naturalUnemploymentPct: 5.2,
      initialInflationPct: 6.0,
      monetaryImpulsePct: -2.5,
      syncWithOmo: false,
      credibilityPct: 90,
      phillipsSlope: 1.1,
      adaptiveSpeedPct: 45,
      supplyShockPct: 0.0,
    },
  },
  {
    id: "adaptive_disinflation",
    label: "Disinflasi Adaptif Lambat",
    description:
      "Pengetatan -2,5% saat ekspektasi masih melihat ke belakang memicu resesi panjang & rasio pengorbanan tinggi.",
    params: {
      expectationMode: "adaptive",
      naturalUnemploymentPct: 5.2,
      initialInflationPct: 6.0,
      monetaryImpulsePct: -2.5,
      syncWithOmo: false,
      credibilityPct: 35,
      phillipsSlope: 1.1,
      adaptiveSpeedPct: 40,
      supplyShockPct: 0.0,
    },
  },
];

export function computeOmoImpliedInflationImpulse(
  moneyParams: MoneyMultiplierParams
): number {
  const activeSim = runMoneyMultiplierSimulation(moneyParams);
  const zeroOmoSim = runMoneyMultiplierSimulation({
    ...moneyParams,
    omoInjectionTrilIdr: 0,
  });
  const baseM1 = Math.max(400, zeroOmoSim.m1TrilIdr);
  const pctExpansion = activeSim.deltaM1FromOmoTrilIdr / baseM1;
  // Scale money growth delta + BI-rate deviation from neutral 5.75% anchor into inflation impulse
  const rateStimulus = (5.75 - moneyParams.policyRatePct) * 0.25;
  return clamp(round2(pctExpansion * 18 + rateStimulus), -5.0, 5.0);
}

function simulateSinglePhillipsRegime(
  mode: PhillipsExpectationMode,
  uStar: number,
  pi0: number,
  impulse: number,
  theta: number,
  alpha: number,
  lambda: number,
  eps1: number
): {
  trajectory: PhillipsTrajectoryPoint[];
  cumulativeAbsGap: number;
  sacrificeOrGainRatio: number;
} {
  const gamma = 1.0; // Aggregate demand Okun link slope
  const piTarget = pi0 + impulse;
  const trajectory: PhillipsTrajectoryPoint[] = [
    {
      period: 0,
      label: "t=0 (Awal)",
      expectedInflationPct: round2(pi0),
      actualInflationPct: round2(pi0),
      unemploymentPct: round2(uStar),
      unemploymentGapPct: 0,
      supplyShockPct: 0,
    },
  ];

  let prevPi = pi0;
  let prevPiE = pi0;
  let cumulativeGap = 0;

  for (let t = 1; t <= 8; t += 1) {
    const epsT = t === 1 ? eps1 : eps1 * Math.pow(0.4, t - 1);
    let piE = piTarget;

    if (mode === "rational_anticipated") {
      // Partial credibility converges quickly over t>=2 as agents observe policy commitment
      const effectiveTheta =
        t === 1 ? theta : 1 - (1 - theta) * Math.pow(0.3, t - 1);
      piE = pi0 + effectiveTheta * impulse;
    } else if (mode === "rational_surprise") {
      // Surprise only lasts in t=1; rational agents immediately internalize new regime in t>=2
      piE = t === 1 ? pi0 : piTarget;
    } else {
      // Adaptive backward-looking expectations
      piE = t === 1 ? pi0 : lambda * prevPi + (1 - lambda) * prevPiE;
    }

    const uRaw =
      uStar - (piTarget - piE) / (alpha + gamma) + epsT / (alpha + gamma);
    const uT = clamp(uRaw, 1.5, 14.0);
    const piT =
      (alpha * piTarget + gamma * piE) / (alpha + gamma) +
      (gamma / (alpha + gamma)) * epsT;

    const gap = uT - uStar;
    cumulativeGap += Math.abs(gap);

    trajectory.push({
      period: t,
      label: `t=${t}`,
      expectedInflationPct: round2(piE),
      actualInflationPct: round2(piT),
      unemploymentPct: round2(uT),
      unemploymentGapPct: round2(gap),
      supplyShockPct: round2(epsT),
    });

    prevPi = piT;
    prevPiE = piE;
  }

  const endPi = trajectory[trajectory.length - 1].actualInflationPct;
  const inflationDeltaAbs = Math.abs(endPi - pi0);
  const ratio =
    inflationDeltaAbs >= 0.05 ? round2(cumulativeGap / inflationDeltaAbs) : 0;

  return {
    trajectory,
    cumulativeAbsGap: round2(cumulativeGap),
    sacrificeOrGainRatio: ratio,
  };
}

export function runRationalPhillipsSimulation(
  moneyParams: MoneyMultiplierParams,
  phillipsParams: RationalPhillipsParams
): RationalPhillipsResult {
  const omoImpliedImpulsePct = computeOmoImpliedInflationImpulse(moneyParams);
  const effectiveImpulse = phillipsParams.syncWithOmo
    ? omoImpliedImpulsePct
    : clamp(phillipsParams.monetaryImpulsePct, -5.0, 5.0);

  const uStar = clamp(phillipsParams.naturalUnemploymentPct, 3.5, 8.5);
  const pi0 = clamp(phillipsParams.initialInflationPct, 0.5, 12.0);
  const theta = clamp(phillipsParams.credibilityPct / 100, 0, 1);
  const alpha = clamp(phillipsParams.phillipsSlope, 0.4, 2.0);
  const lambda = clamp(phillipsParams.adaptiveSpeedPct / 100, 0.2, 0.85);
  const eps1 = clamp(phillipsParams.supplyShockPct, -3.0, 3.0);

  const mainRun = simulateSinglePhillipsRegime(
    phillipsParams.expectationMode,
    uStar,
    pi0,
    effectiveImpulse,
    theta,
    alpha,
    lambda,
    eps1
  );

  const regimeDefs: Array<{ mode: PhillipsExpectationMode; label: string }> = [
    {
      mode: "rational_anticipated",
      label: "Rasional Antisipasi (Kredibel)",
    },
    {
      mode: "rational_surprise",
      label: "Rasional Kejutan Moneter",
    },
    {
      mode: "adaptive",
      label: "Adaptif Klasik (Backward)",
    },
  ];

  const regimeComparison: PhillipsRegimeBenchmark[] = regimeDefs.map((def) => {
    const sim = simulateSinglePhillipsRegime(
      def.mode,
      uStar,
      pi0,
      effectiveImpulse,
      theta,
      alpha,
      lambda,
      eps1
    );
    const t1 = sim.trajectory[1];
    const tEnd = sim.trajectory[sim.trajectory.length - 1];
    return {
      mode: def.mode,
      label: def.label,
      shortRunInflationPct: t1.actualInflationPct,
      shortRunUnemploymentPct: t1.unemploymentPct,
      shortRunDeltaUPct: t1.unemploymentGapPct,
      longRunInflationPct: tEnd.actualInflationPct,
      longRunUnemploymentPct: tEnd.unemploymentPct,
      cumulativeUnemploymentGapAbsPct: sim.cumulativeAbsGap,
      sacrificeOrGainRatio: sim.sacrificeOrGainRatio,
    };
  });

  const t1 = mainRun.trajectory[1];
  const tEnd = mainRun.trajectory[mainRun.trajectory.length - 1];
  const targetInflationPct = round2(pi0 + effectiveImpulse);

  // Build SRPC curves over unemployment range [u* - 3, u* + 3]
  const uMin = Math.max(1.5, round1(uStar - 3.0));
  const uMax = Math.min(12.0, round1(uStar + 3.0));
  const steps = 12;
  const curves: PhillipsCurvePoint[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const u = round2(uMin + ((uMax - uMin) * i) / steps);
    const srpcInitial = round2(pi0 - alpha * (u - uStar));
    const srpcShortRun = round2(
      t1.expectedInflationPct - alpha * (u - uStar) + eps1
    );
    const srpcLongRun = round2(targetInflationPct - alpha * (u - uStar));
    curves.push({
      unemploymentPct: u,
      srpcInitialPct: srpcInitial,
      srpcShortRunPct: srpcShortRun,
      srpcLongRunPct: srpcLongRun,
    });
  }

  const isDisinflation = effectiveImpulse < -0.05;
  const isPolicyIneffective =
    phillipsParams.expectationMode === "rational_anticipated" &&
    Math.abs(t1.unemploymentGapPct) <= 0.08 &&
    Math.abs(eps1) <= 0.05;

  let theoreticalVerdict = "";
  let policyImplication = "";

  if (isPolicyIneffective) {
    theoreticalVerdict = `Proposisi Ketidakefektifan Kebijakan (Lucas–Sargent–Wallace) berlaku: karena kebijakan moneter terantisipasi penuh (θ=${Math.round(theta * 100)}%), ekspektasi inflasi langsung melonjak ke ${fmtPct(t1.expectedInflationPct)} sehingga pengangguran tetap bertahan di u* = ${fmtPct(uStar)} bahkan dalam jangka pendek.`;
  } else if (phillipsParams.expectationMode === "rational_surprise") {
    const dir = t1.unemploymentGapPct < 0 ? "turun sementara" : "naik sementara";
    theoreticalVerdict = `Kejutan moneter pada t=1 menggeser perekonomian sepanjang SRPC₀ sehingga pengangguran ${dir} ke ${fmtPct(t1.unemploymentPct)} (Δu ${t1.unemploymentGapPct >= 0 ? "+" : ""}${round2(t1.unemploymentGapPct)}%). Namun agen rasional segera merevisi ekspektasi pada t≥2 dan menarik pengangguran kembali ke LRPC vertikal u* = ${fmtPct(uStar)}.`;
  } else if (phillipsParams.expectationMode === "rational_anticipated") {
    theoreticalVerdict = `Kredibilitas parsial (θ=${Math.round(theta * 100)}%) meninggalkan celah kejutan sebesar ${round2((1 - theta) * Math.abs(effectiveImpulse))}% di t=1, menimbulkan deviasi pengangguran jangka pendek sebesar ${round2(t1.unemploymentGapPct)}% sebelum ekspektasi konvergen ke ${fmtPct(targetInflationPct)} dan LRPC kembali tegak.`;
  } else {
    theoreticalVerdict = `Dengan ekspektasi adaptif (λ=${Math.round(lambda * 100)}%), persepsi inflasi tertinggal di belakang kebijakan sehingga deviasi dari u* = ${fmtPct(uStar)} bertahan selama beberapa periode dengan deviasi kumulatif ${round2(mainRun.cumulativeAbsGap)}%-tahun.`;
  }

  if (isDisinflation) {
    const rationalCost =
      regimeComparison[0]?.cumulativeUnemploymentGapAbsPct ?? 0;
    const adaptiveCost =
      regimeComparison[2]?.cumulativeUnemploymentGapAbsPct ?? 0;
    policyImplication = `Untuk disinflasi ${round2(effectiveImpulse)}%, komunikasi BI yang kredibel (ekspektasi rasional) menekan deviasi kumulatif pengangguran menjadi ${round2(rationalCost)}%-tahun dibanding ${round2(adaptiveCost)}%-tahun pada ekspektasi adaptif.`;
  } else {
    policyImplication = `Stimulus moneter (impuls ${effectiveImpulse >= 0 ? "+" : ""}${round2(effectiveImpulse)}%) hanya mampu membeli penurunan pengangguran jangka pendek jika tidak terantisipasi publik; dalam jangka panjang (LRPC), ekspansi uang murni menjadi inflasi ${fmtPct(tEnd.actualInflationPct)}.`;
  }

  return {
    effectiveImpulsePct: round2(effectiveImpulse),
    omoImpliedImpulsePct,
    targetInflationPct,
    nairuPct: round2(uStar),
    shortRunInflationPct: t1.actualInflationPct,
    shortRunUnemploymentPct: t1.unemploymentPct,
    shortRunDeltaInflationPct: round2(t1.actualInflationPct - pi0),
    shortRunDeltaUnemploymentPct: t1.unemploymentGapPct,
    longRunInflationPct: tEnd.actualInflationPct,
    longRunUnemploymentPct: tEnd.unemploymentPct,
    cumulativeUnemploymentGapAbsPct: mainRun.cumulativeAbsGap,
    sacrificeOrGainRatio: mainRun.sacrificeOrGainRatio,
    isDisinflation,
    isPolicyIneffective,
    trajectory: mainRun.trajectory,
    curves,
    regimeComparison,
    theoreticalVerdict,
    policyImplication,
  };
}

function fmtPct(v: number): string {
  return `${round2(v).toFixed(2)}%`;
}

// ============================================================================
// LIQUIDITY TRAP (ZLB) & QUANTITATIVE EASING (QE) EFFECTIVENESS EXTENSION
// ============================================================================

export interface LiquidityTrapParams {
  nominalRatePct: number; // 0.0 - 5.0 % (suku bunga nominal / BI-Rate)
  qeScaleTrilIdr: number; // 0 - 1500 T Rp (pembelian aset besar-besaran / QE)
  longTermBondSharePct: number; // 0 - 100 % (0% = OMO jangka pendek, 100% = obligasi tenor panjang)
  forwardGuidanceCredibilityPct: number; // 0 - 100 % (kredibilitas jangkar ekspektasi inflasi)
  initialExpectedInflationPct: number; // -1.5 - 3.5 % (ekspektasi inflasi sebelum QE)
  privateCreditAppetitePct: number; // 10 - 100 % (selera pinjaman & investasi sektor riil)
  fiscalCoordinationPct: number; // 0 - 100 % (dukungan stimulus fiskal bersamaan)
}

export interface LiquidityTrapCurvePoint {
  moneySupplyTrilIdr: number;
  moneyDemandRatePct: number;
}

export interface QeSweepCurvePoint {
  qeTrilIdr: number;
  shortTermOmoGdpPct: number;
  longTermQeFgGdpPct: number;
  qePlusFiscalGdpPct: number;
}

export interface LiquidityTrapStrategyComparison {
  id: string;
  label: string;
  hoardingRatePct: number;
  effectiveMultiplier: number;
  longYieldAfterPct: number;
  realRateAfterPct: number;
  gdpBoostPct: number;
  effectivenessPct: number;
}

export interface LiquidityTrapPreset {
  id: string;
  label: string;
  description: string;
  params: LiquidityTrapParams;
}

export interface LiquidityTrapResult {
  trapSeverity:
    | "Perangkap Likuiditas Parah"
    | "Zona Mendekati ZLB"
    | "Normal (Transmisi Aktif)";
  zlbFloorPct: number;
  effectiveNominalRatePct: number;
  normalTimesMultiplier: number;
  effectiveQeMultiplier: number;
  hoardingRatePct: number;
  idleReservesTrilIdr: number;
  activeCreditTrilIdr: number;
  velocityBefore: number;
  velocityAfter: number;
  velocityChangePct: number;
  longYieldBeforePct: number;
  longYieldAfterPct: number;
  termPremiumCompressionBps: number;
  expectedInflationAfterQePct: number;
  realRateBeforePct: number;
  realRateAfterPct: number;
  realGdpBoostPct: number;
  qeEffectivenessPct: number;
  baselineMoneyTrilIdr: number;
  postQeMoneySupplyTrilIdr: number;
  moneyDemandCurve: LiquidityTrapCurvePoint[];
  qeSweep: QeSweepCurvePoint[];
  strategyComparison: LiquidityTrapStrategyComparison[];
  diagnosisText: string;
  policyVerdict: string;
}

export const DEFAULT_LIQUIDITY_TRAP_PARAMS: LiquidityTrapParams = {
  nominalRatePct: 0.25,
  qeScaleTrilIdr: 600,
  longTermBondSharePct: 70,
  forwardGuidanceCredibilityPct: 65,
  initialExpectedInflationPct: 0.2,
  privateCreditAppetitePct: 30,
  fiscalCoordinationPct: 25,
};

export const LIQUIDITY_TRAP_PRESETS: LiquidityTrapPreset[] = [
  {
    id: "japan_zlb_trap",
    label: "Perangkap Klasik (ZLB Parah)",
    description:
      "Suku bunga 0,10% dengan deflasi ringan dan kredit swasta lesu: sebagian besar cadangan QE mengendap di bank.",
    params: {
      nominalRatePct: 0.1,
      qeScaleTrilIdr: 700,
      longTermBondSharePct: 40,
      forwardGuidanceCredibilityPct: 25,
      initialExpectedInflationPct: -0.5,
      privateCreditAppetitePct: 20,
      fiscalCoordinationPct: 10,
    },
  },
  {
    id: "short_omo_zlb",
    label: "OMO Tenor Pendek di ZLB (Mandul)",
    description:
      "Pembelian SBN tenor pendek (0% jangka panjang) di ZLB hanya menukar aset bebas bunga tanpa mendorong kredit.",
    params: {
      nominalRatePct: 0.15,
      qeScaleTrilIdr: 600,
      longTermBondSharePct: 0,
      forwardGuidanceCredibilityPct: 20,
      initialExpectedInflationPct: 0.0,
      privateCreditAppetitePct: 25,
      fiscalCoordinationPct: 0,
    },
  },
  {
    id: "qe_long_fg",
    label: "QE Panjang + Forward Guidance",
    description:
      "Pembelian obligasi panjang 85% plus forward guidance kredibel menekan imbal hasil tenor panjang & suku bunga riil ke negatif.",
    params: {
      nominalRatePct: 0.25,
      qeScaleTrilIdr: 800,
      longTermBondSharePct: 85,
      forwardGuidanceCredibilityPct: 85,
      initialExpectedInflationPct: 0.4,
      privateCreditAppetitePct: 45,
      fiscalCoordinationPct: 30,
    },
  },
  {
    id: "normal_non_zlb",
    label: "Normal Non-ZLB (Pembanding)",
    description:
      "Pada suku bunga 4,5% dan permintaan kredit sehat, transmisi moneter dan multiplier kredit berjalan kuat.",
    params: {
      nominalRatePct: 4.5,
      qeScaleTrilIdr: 300,
      longTermBondSharePct: 50,
      forwardGuidanceCredibilityPct: 75,
      initialExpectedInflationPct: 2.8,
      privateCreditAppetitePct: 80,
      fiscalCoordinationPct: 20,
    },
  },
];

function evaluateQeStrategy(
  moneyParams: MoneyMultiplierParams,
  trapParams: LiquidityTrapParams,
  normalMult: number
) {
  const zlbFloor = 0.1;
  const nomRate = clamp(trapParams.nominalRatePct, 0, 5.0);
  const qeScale = clamp(trapParams.qeScaleTrilIdr, 0, 1500);
  const longShare = clamp(trapParams.longTermBondSharePct / 100, 0, 1);
  const fgCred = clamp(trapParams.forwardGuidanceCredibilityPct / 100, 0, 1);
  const piE0 = clamp(trapParams.initialExpectedInflationPct, -1.5, 3.5);
  const creditAppetite = clamp(trapParams.privateCreditAppetitePct / 100, 0.1, 1);
  const fiscalShare = clamp(trapParams.fiscalCoordinationPct / 100, 0, 1);

  // Proximity to ZLB (1.0 right at 0%, decays smoothly toward 0 above 2.5%)
  const zlbProximity = Math.exp(-Math.pow(nomRate / 1.15, 1.8));

  // Share of QE reserves hoarded as idle excess reserves instead of flowing into bank loans
  // Near ZLB + weak private credit appetite + short-term OMO -> hoarding up to ~90%
  const rawHoarding =
    zlbProximity * (0.58 + 0.34 * (1 - creditAppetite) - 0.12 * longShare) +
    (1 - zlbProximity) * (0.12 + 0.25 * (1 - creditAppetite));
  const hoardingRate = clamp(rawHoarding, 0.08, 0.93);

  const idleReserves = qeScale * hoardingRate;
  const activeCredit = qeScale * (1 - hoardingRate);

  // Effective marginal multiplier of QE money creation
  const effectiveMultiplier = clamp(
    normalMult * (1 - hoardingRate * 0.88) + 0.12 * fgCred * longShare,
    0.15,
    normalMult
  );

  // Term premium compression via Portfolio Balance Channel (requires long-duration purchases)
  const baseTermPremium = 1.65 + 0.45 * (1 - creditAppetite);
  const longYieldBefore = nomRate + baseTermPremium;
  const qeIntensity = qeScale / 1000;
  const termCompressionPct = clamp(
    longShare * (1.25 * (1 - Math.exp(-1.6 * qeIntensity))) * (0.65 + 0.35 * zlbProximity),
    0,
    1.6
  );
  const longYieldAfter = Math.max(zlbFloor + 0.15, longYieldBefore - termCompressionPct);

  // Forward guidance lifts expected inflation via credible commitment
  const piEBoost =
    fgCred *
    (0.35 + 1.45 * qeIntensity * (0.55 + 0.45 * longShare)) *
    (0.6 + 0.4 * fiscalShare);
  const piEAfter = piE0 + piEBoost;

  const realRateBefore = nomRate - piE0;
  // Nominal rate cannot fall below ZLB floor when QE adds short-term liquidity at ZLB;
  // outside ZLB, QE pushes nominal rate down gently up to 75 bps
  const nomReductionNonZlb =
    (1 - zlbProximity) * Math.min(0.85, 0.65 * qeIntensity);
  const effectiveNomAfter = Math.max(zlbFloor, nomRate - nomReductionNonZlb);
  const realRateAfter = effectiveNomAfter - piEAfter;

  // Aggregate real GDP boost (%):
  // 1) Bank lending channel (activeCredit)
  // 2) Portfolio balance long-yield compression channel
  // 3) Real interest rate decline via forward guidance
  // 4) Fiscal coordination multiplier (strongest at ZLB because no crowding-out!)
  const lendingContribution =
    (activeCredit / Math.max(400, moneyParams.baseMoneyTrilIdr)) *
    2.4 *
    creditAppetite;
  const portfolioContribution = termCompressionPct * 0.95;
  const realRateContribution = Math.max(0, realRateBefore - realRateAfter) * 0.72;
  const fiscalContribution =
    fiscalShare * (1.1 + 1.35 * zlbProximity) * (0.5 + 0.5 * Math.min(1, qeIntensity + 0.3));

  const gdpBoost =
    qeScale === 0 && fiscalShare === 0
      ? 0
      : round2(
          lendingContribution +
            portfolioContribution +
            realRateContribution +
            fiscalContribution
        );

  // Velocity drop when QE turns into idle reserves without proportional GDP growth
  const velocityBefore = round2(1.42 + 0.35 * creditAppetite - 0.18 * zlbProximity);
  const baseM = Math.max(500, moneyParams.baseMoneyTrilIdr);
  const moneyExpansionRatio = (qeScale * (1 - hoardingRate * 0.35)) / baseM;
  const velocityAfter = round2(
    clamp(
      velocityBefore * ((1 + gdpBoost / 100) / Math.max(1, 1 + moneyExpansionRatio * 0.85)),
      0.55,
      2.2
    )
  );
  const velocityChangePct = round2(
    ((velocityAfter - velocityBefore) / velocityBefore) * 100
  );

  // QE Pass-through effectiveness (0-100%)
  const theoreticalMaxBoost = Math.max(
    1.2,
    (qeScale / 500) * 1.45 + 1.4
  );
  const effectivenessPct = clamp(
    round1((gdpBoost / theoreticalMaxBoost) * 100),
    0,
    100
  );

  return {
    zlbFloor,
    zlbProximity,
    effectiveNominalRatePct: round2(effectiveNomAfter),
    effectiveQeMultiplier: round2(effectiveMultiplier),
    hoardingRatePct: round1(hoardingRate * 100),
    idleReservesTrilIdr: round1(idleReserves),
    activeCreditTrilIdr: round1(activeCredit),
    velocityBefore,
    velocityAfter,
    velocityChangePct,
    longYieldBeforePct: round2(longYieldBefore),
    longYieldAfterPct: round2(longYieldAfter),
    termPremiumCompressionBps: Math.round(termCompressionPct * 100),
    expectedInflationAfterQePct: round2(piEAfter),
    realRateBeforePct: round2(realRateBefore),
    realRateAfterPct: round2(realRateAfter),
    realGdpBoostPct: gdpBoost,
    qeEffectivenessPct: effectivenessPct,
  };
}

export function runLiquidityTrapSimulation(
  moneyParams: MoneyMultiplierParams,
  trapParams: LiquidityTrapParams
): LiquidityTrapResult {
  const moneyRes = runMoneyMultiplierSimulation(moneyParams);
  const normalMult = moneyRes.m1Multiplier;

  const core = evaluateQeStrategy(moneyParams, trapParams, normalMult);

  let trapSeverity: LiquidityTrapResult["trapSeverity"] =
    "Normal (Transmisi Aktif)";
  if (trapParams.nominalRatePct <= 0.75 && core.hoardingRatePct >= 55) {
    trapSeverity = "Perangkap Likuiditas Parah";
  } else if (trapParams.nominalRatePct <= 1.75 || core.hoardingRatePct >= 42) {
    trapSeverity = "Zona Mendekati ZLB";
  }

  // Non-linear Liquidity Preference curve L(i): steep at high M_0 scarcity, flat horizontal asymptotic at ZLB
  const baseM = Math.max(800, moneyParams.baseMoneyTrilIdr);
  const baselineMoneyTrilIdr = round1(baseM);
  const postQeMoneySupplyTrilIdr = round1(baseM + trapParams.qeScaleTrilIdr);
  const minX = round1(baseM * 0.45);
  const maxX = round1(Math.max(baseM * 2.1, postQeMoneySupplyTrilIdr * 1.15));

  // Calibrate L(i) curve so that at baseM it aligns realistically near nominalRatePct, flattening at zlbFloor
  const kneeM = baseM * (trapParams.nominalRatePct <= 0.75 ? 0.85 : 1.35);
  const moneyDemandCurve: LiquidityTrapCurvePoint[] = [];
  const curveSteps = 32;
  for (let idx = 0; idx <= curveSteps; idx += 1) {
    const m = round1(minX + ((maxX - minX) * idx) / curveSteps);
    // Exponential asymptotic decay toward zlbFloorPct
    const aboveFloor =
      Math.max(0.4, trapParams.nominalRatePct - core.zlbFloor + 0.35) *
      Math.exp(-(m - baseM) / (baseM * 0.32));
    const rate = clamp(
      core.zlbFloor +
        (m < kneeM
          ? Math.max(aboveFloor, 0.25 + ((kneeM - m) / kneeM) * 6.5)
          : Math.min(aboveFloor, 0.08 + 2.8 * Math.exp(-(m - kneeM) / (baseM * 0.28)))),
      core.zlbFloor,
      9.5
    );
    moneyDemandCurve.push({
      moneySupplyTrilIdr: m,
      moneyDemandRatePct: round2(rate),
    });
  }

  // QE Scale Sweep comparing 3 policy mixes from 0 to 1500 T Rp
  const qeSteps = [0, 200, 400, 600, 800, 1000, 1200, 1500];
  const qeSweep: QeSweepCurvePoint[] = qeSteps.map((qe) => {
    const shortOmo = evaluateQeStrategy(
      moneyParams,
      {
        ...trapParams,
        qeScaleTrilIdr: qe,
        longTermBondSharePct: 0,
        forwardGuidanceCredibilityPct: 15,
        fiscalCoordinationPct: 0,
      },
      normalMult
    );
    const longQeFg = evaluateQeStrategy(
      moneyParams,
      {
        ...trapParams,
        qeScaleTrilIdr: qe,
        longTermBondSharePct: 85,
        forwardGuidanceCredibilityPct: 85,
        fiscalCoordinationPct: 0,
      },
      normalMult
    );
    const qeFiscal = evaluateQeStrategy(
      moneyParams,
      {
        ...trapParams,
        qeScaleTrilIdr: qe,
        longTermBondSharePct: 85,
        forwardGuidanceCredibilityPct: 85,
        fiscalCoordinationPct: 80,
      },
      normalMult
    );
    return {
      qeTrilIdr: qe,
      shortTermOmoGdpPct: shortOmo.realGdpBoostPct,
      longTermQeFgGdpPct: longQeFg.realGdpBoostPct,
      qePlusFiscalGdpPct: qeFiscal.realGdpBoostPct,
    };
  });

  // 4-Strategy Comparison Table at current QE scale & nominal rate
  const strategies: Array<{
    id: string;
    label: string;
    override: Partial<LiquidityTrapParams>;
  }> = [
    {
      id: "omo_short",
      label: "OMO Tenor Pendek Saja (0% Panjang, Tanpa FG)",
      override: {
        longTermBondSharePct: 0,
        forwardGuidanceCredibilityPct: 10,
        fiscalCoordinationPct: 0,
      },
    },
    {
      id: "qe_long_only",
      label: "QE Obligasi Panjang Saja (85% Panjang, FG Rendah)",
      override: {
        longTermBondSharePct: 85,
        forwardGuidanceCredibilityPct: 15,
        fiscalCoordinationPct: 0,
      },
    },
    {
      id: "qe_fg",
      label: "QE Panjang + Forward Guidance Kredibel (85%)",
      override: {
        longTermBondSharePct: 85,
        forwardGuidanceCredibilityPct: 85,
        fiscalCoordinationPct: 0,
      },
    },
    {
      id: "qe_fiscal",
      label: "QE + Forward Guidance + Stimulus Fiskal (80%)",
      override: {
        longTermBondSharePct: 85,
        forwardGuidanceCredibilityPct: 85,
        fiscalCoordinationPct: 80,
      },
    },
  ];

  const strategyComparison: LiquidityTrapStrategyComparison[] = strategies.map(
    (s) => {
      const sim = evaluateQeStrategy(
        moneyParams,
        { ...trapParams, ...s.override },
        normalMult
      );
      return {
        id: s.id,
        label: s.label,
        hoardingRatePct: sim.hoardingRatePct,
        effectiveMultiplier: sim.effectiveQeMultiplier,
        longYieldAfterPct: sim.longYieldAfterPct,
        realRateAfterPct: sim.realRateAfterPct,
        gdpBoostPct: sim.realGdpBoostPct,
        effectivenessPct: sim.qeEffectivenessPct,
      };
    }
  );

  let diagnosisText = "";
  if (trapSeverity === "Perangkap Likuiditas Parah") {
    diagnosisText = `Pada suku bunga nominal ${fmtPct(trapParams.nominalRatePct)}, perekonomian terjebak di bagian datar kurva permintaan uang (ZLB). Dari suntikan QE Rp ${round1(trapParams.qeScaleTrilIdr)} T, sekitar ${round1(core.hoardingRatePct)}% (Rp ${core.idleReservesTrilIdr} T) mengendap sebagai cadangan berlebih dan menekan perputaran uang (${core.velocityChangePct >= 0 ? "+" : ""}${core.velocityChangePct}%).`;
  } else if (trapSeverity === "Zona Mendekati ZLB") {
    diagnosisText = `Suku bunga nominal ${fmtPct(trapParams.nominalRatePct)} berada di zona batas bawah dengan rasio penimbunan cadangan ${round1(core.hoardingRatePct)}%. Multiplier QE efektif turun menjadi ${core.effectiveQeMultiplier}× dibanding ${normalMult}× pada kondisi normal.`;
  } else {
    diagnosisText = `Di luar perangkap likuiditas (suku bunga ${fmtPct(trapParams.nominalRatePct)}), kurva permintaan uang masih miring ke bawah sehingga pelonggaran moneter tetap menyalurkan Rp ${core.activeCreditTrilIdr} T kredit produktif dengan multiplier ${core.effectiveQeMultiplier}×.`;
  }

  let policyVerdict = "";
  if (trapParams.longTermBondSharePct < 20 && trapParams.nominalRatePct <= 0.75) {
    policyVerdict = `Membeli SBN tenor pendek di ZLB bersifat mandul karena hanya menukar obligasi bebas bunga dengan cadangan bank. Alihkan ke pembelian obligasi tenor panjang + forward guidance untuk menekan imbal hasil panjang (${core.termPremiumCompressionBps} bps) atau koordinasikan dengan stimulus fiskal.`;
  } else if (core.realRateAfterPct < 0) {
    policyVerdict = `Kombinasi QE obligasi panjang (${trapParams.longTermBondSharePct}%) dan forward guidance (${trapParams.forwardGuidanceCredibilityPct}%) berhasil menaikkan ekspektasi inflasi ke ${fmtPct(core.expectedInflationAfterQePct)} sehingga suku bunga riil turun ke ${fmtPct(core.realRateAfterPct)} dan mendorong output +${core.realGdpBoostPct}%.`;
  } else {
    policyVerdict = `Suku bunga riil masih positif (${fmtPct(core.realRateAfterPct)}). Memperkuat kredibilitas forward guidance dan memperbesar porsi koordinasi fiskal dibutuhkan agar ekonomi keluar dari jebakan deflasi/ZLB (dorongan PDB saat ini +${core.realGdpBoostPct}%).`;
  }

  return {
    trapSeverity,
    zlbFloorPct: core.zlbFloor,
    effectiveNominalRatePct: core.effectiveNominalRatePct,
    normalTimesMultiplier: normalMult,
    effectiveQeMultiplier: core.effectiveQeMultiplier,
    hoardingRatePct: core.hoardingRatePct,
    idleReservesTrilIdr: core.idleReservesTrilIdr,
    activeCreditTrilIdr: core.activeCreditTrilIdr,
    velocityBefore: core.velocityBefore,
    velocityAfter: core.velocityAfter,
    velocityChangePct: core.velocityChangePct,
    longYieldBeforePct: core.longYieldBeforePct,
    longYieldAfterPct: core.longYieldAfterPct,
    termPremiumCompressionBps: core.termPremiumCompressionBps,
    expectedInflationAfterQePct: core.expectedInflationAfterQePct,
    realRateBeforePct: core.realRateBeforePct,
    realRateAfterPct: core.realRateAfterPct,
    realGdpBoostPct: core.realGdpBoostPct,
    qeEffectivenessPct: core.qeEffectivenessPct,
    baselineMoneyTrilIdr,
    postQeMoneySupplyTrilIdr,
    moneyDemandCurve,
    qeSweep,
    strategyComparison,
    diagnosisText,
    policyVerdict,
  };
}


