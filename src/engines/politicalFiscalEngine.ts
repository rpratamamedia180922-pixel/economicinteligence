export type GovernanceStatus =
  | "Disiplin & Layanan Unggul"
  | "Desentralisasi Berimbang"
  | "Distorsi Siklus Pemilu"
  | "Bahaya Moral & Defisit Struktural";

export interface PoliticalFiscalParams {
  /** Pre-election populist spending impulse (0–40%) */
  electoralPopulistImpulsePct: number;
  /** Share of national budget transferred to subnational governments DAU/DAK (5–60%) */
  decentralizationTransferPct: number;
  /** Subnational own-source tax autonomy / PAD share of regional budget (5–75%) */
  localTaxAutonomyPct: number;
  /** Fiscal rule deficit ceiling & enforcement strictness (10–95%) */
  fiscalRuleStrictnessPct: number;
  /** Budget transparency, e-audit & media oversight (15–95%) */
  budgetTransparencyPct: number;
  /** Independence of fiscal council & central bank anti-monetization stance (10–95%) */
  fiscalCouncilIndependencePct: number;
  /** Legislative coalition fragmentation (1–8 effective blocs) */
  coalitionFragmentationIdx: number;
  /** Subnational debt bailout expectation / soft budget constraint (0–85%) */
  subnationalBailoutRiskPct: number;
  /** Subnational bureaucratic & planning capacity (20–95%) */
  bureaucracyCapacityPct: number;
  /** Statutory capital & infrastructure spending floor mandate (10–55%) */
  capitalFloorMandatePct: number;
}

export interface PoliticalCaseStudy {
  id: string;
  episode: string;
  shortLabel: string;
  periodLabel: string;
  categoryTag: string;
  subtitleId: string;
  noteId: string;
  keyLessonId: string;
  defaultParams: PoliticalFiscalParams;
}

export interface ElectoralQuarterPoint {
  quarter: number;
  label: string;
  phase: string;
  fiscalDeficitPctGdp: number;
  populistSpendSharePct: number;
  capitalSpendSharePct: number;
  demandInflationAddPct: number;
  publicServiceIdx: number;
}

export interface GovernmentTierOutcome {
  tier: string;
  shortTier: string;
  transferDependencePct: number;
  flypaperDistortionIdx: number;
  capitalRatioPct: number;
  serviceQualityIdx: number;
}

export interface PoliticalFiscalResult {
  peakDeficitPctGdp: number;
  avgDeficitPctGdp: number;
  electoralDeficitSwingPct: number;
  electoralInflationAddPct: number;
  endingPublicServiceIdx: number;
  capitalSpendAvgPct: number;
  populistSpendPeakPct: number;
  flypaperDistortionIdx: number;
  spendingEfficiencyScore: number;
  governanceScore: number;
  status: GovernanceStatus;
  timeline: ElectoralQuarterPoint[];
  tiers: GovernmentTierOutcome[];
  narrativeId: string;
}

export interface ElectionRuleCell {
  electoralPopulistImpulsePct: number;
  fiscalRuleStrictnessPct: number;
  peakDeficitPctGdp: number;
  electoralInflationAddPct: number;
}

export interface TransferTransparencyCell {
  decentralizationTransferPct: number;
  budgetTransparencyPct: number;
  endingPublicServiceIdx: number;
  flypaperDistortionIdx: number;
}

export interface DecentralizationSweepPoint {
  decentralizationTransferPct: number;
  endingPublicServiceIdx: number;
  flypaperDistortionIdx: number;
  spendingEfficiencyScore: number;
  peakDeficitPctGdp: number;
}

export interface PoliticalPreset {
  id: string;
  label: string;
  description: string;
  params: Partial<PoliticalFiscalParams>;
}

export interface SavedPoliticalScenario {
  id: string;
  name: string;
  createdAt: string;
  caseId: string;
  episodeLabel: string;
  params: PoliticalFiscalParams;
  peakDeficitPctGdp: number;
  endingPublicServiceIdx: number;
  flypaperDistortionIdx: number;
  governanceScore: number;
  status: GovernanceStatus;
}

const STORAGE_KEY = "ei_political_fiscal_scenarios_v1";
const MAX_SAVED_SCENARIOS = 6;
const TOTAL_QUARTERS = 16;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

function round2(v: number): number {
  return Math.round(v * 100) / 100;
}

export const POLITICAL_CASE_STUDIES: PoliticalCaseStudy[] = [
  {
    id: "id_otda_dau",
    episode: "Indonesia — Otonomi Daerah, DAU/DAK & Siklus Pilkada",
    shortLabel: "RI Otda & Pilkada",
    periodLabel: "2004–2025",
    categoryTag: "Kasus RI · Desentralisasi & Flypaper",
    subtitleId:
      "Transfer DAU/DAK besar menopang belanja daerah, namun rasio PAD rendah memicu ketergantungan transfer dan belanja rutin tinggi.",
    noteId:
      "Dalam literatur desentralisasi fiskal Indonesia, ketergantungan tinggi kabupaten/kota pada transfer pusat (DAU) kerap memunculkan flypaper effect: belanja pegawai membengkak sementara porsi belanja modal infrastruktur tertekan menjelang tahun politik daerah.",
    keyLessonId:
      "Memperkuat basis pajak daerah (PAD), transparansi e-budgeting, dan alokasi berbasis kinerja memangkas distorsi belanja populis daerah.",
    defaultParams: {
      electoralPopulistImpulsePct: 22,
      decentralizationTransferPct: 36,
      localTaxAutonomyPct: 24,
      fiscalRuleStrictnessPct: 72,
      budgetTransparencyPct: 58,
      fiscalCouncilIndependencePct: 70,
      coalitionFragmentationIdx: 5,
      subnationalBailoutRiskPct: 28,
      bureaucracyCapacityPct: 54,
      capitalFloorMandatePct: 26,
    },
  },
  {
    id: "id_hkpd_rule",
    episode: "Indonesia — Aturan Defisit 3% & UU HKPD",
    shortLabel: "RI UU HKPD 3%",
    periodLabel: "2022–2030",
    categoryTag: "Kasus RI · Disiplin Fiskal & Belanja Modal",
    subtitleId:
      "Harmonisasi transfer daerah mewajibkan porsi belanja infrastruktur minimal 40% dan membatasi belanja pegawai di tengah aturan defisit 3% PDB.",
    noteId:
      "UU Hubungan Keuangan antara Pemerintah Pusat dan Daerah (HKPD) membatasi belanja pegawai maksimal 30% dan mengamanatkan belanja infrastruktur pelayanan publik 40%, berpadu dengan batas defisit konsolidasi 3% PDB dalam UU Keuangan Negara.",
    keyLessonId:
      "Aturan batas defisit yang kredibel ditambah mandat belanja modal menjaga siklus pemilu tetap produktif tanpa meledakkan premi utang.",
    defaultParams: {
      electoralPopulistImpulsePct: 18,
      decentralizationTransferPct: 34,
      localTaxAutonomyPct: 34,
      fiscalRuleStrictnessPct: 86,
      budgetTransparencyPct: 72,
      fiscalCouncilIndependencePct: 80,
      coalitionFragmentationIdx: 4,
      subnationalBailoutRiskPct: 16,
      bureaucracyCapacityPct: 68,
      capitalFloorMandatePct: 40,
    },
  },
  {
    id: "br_soft_budget",
    episode: "Brasil — Desentralisasi & Krisis Negara Bagian",
    shortLabel: "Brasil",
    periodLabel: "1995–2016",
    categoryTag: "Benchmark Global · Soft Budget Constraint",
    subtitleId:
      "Otonomi belanja daerah tinggi tanpa larangan bailout pusat dan koalisi terfragmentasi memicu pembengkakan defisit struktural.",
    noteId:
      "Sebelum pengesahan Fiscal Responsibility Law yang lebih ketat, pemerintah negara bagian Brasil mengharapkan talangan pusat (bailout) saat belanja pegawai dan pensiun melonjak menjelang pemilu, memperbesar defisit nasional dan inflasi.",
    keyLessonId:
      "Desentralisasi tanpa aturan no-bailout yang tegas menciptakan bahaya moral subnasional dan melemahkan kredibilitas fiskal pusat.",
    defaultParams: {
      electoralPopulistImpulsePct: 30,
      decentralizationTransferPct: 46,
      localTaxAutonomyPct: 32,
      fiscalRuleStrictnessPct: 34,
      budgetTransparencyPct: 46,
      fiscalCouncilIndependencePct: 48,
      coalitionFragmentationIdx: 7,
      subnationalBailoutRiskPct: 74,
      bureaucracyCapacityPct: 48,
      capitalFloorMandatePct: 16,
    },
  },
  {
    id: "gr_euro_pbc",
    episode: "Yunani & Zona Euro — Siklus Pemilu vs Maastricht",
    shortLabel: "Zona Euro / GR",
    periodLabel: "2001–2015",
    categoryTag: "Benchmark Global · Krisis Kredibilitas Fiskal",
    subtitleId:
      "Manipulasi pelaporan anggaran dan dorongan belanja pra-pemilu menembus batas 3% hingga memicu krisis utang kedaulatan.",
    noteId:
      "Ketika transparansi akuntansi lemah dan aturan supranasional gagal ditegakkan secara kredibel di tahun pemilu, lonjakan belanja rutin menciptakan defisit permanen yang memaksa pengetatan menyakitkan pasca-pemilu.",
    keyLessonId:
      "Aturan defisit formal tidak efektif tanpa transparansi audit independen dan sanksi otomatis yang tidak dapat ditunda aktor politik.",
    defaultParams: {
      electoralPopulistImpulsePct: 34,
      decentralizationTransferPct: 18,
      localTaxAutonomyPct: 18,
      fiscalRuleStrictnessPct: 26,
      budgetTransparencyPct: 30,
      fiscalCouncilIndependencePct: 32,
      coalitionFragmentationIdx: 6,
      subnationalBailoutRiskPct: 62,
      bureaucracyCapacityPct: 44,
      capitalFloorMandatePct: 15,
    },
  },
  {
    id: "cn_lgfv_promo",
    episode: "Tiongkok — Turnamen Promosi Daerah & Utang LGFV",
    shortLabel: "Tiongkok LGFV",
    periodLabel: "2010–2025",
    categoryTag: "Benchmark Global · Investasi vs Utang Bayangan",
    subtitleId:
      "Insentif promosi pejabat daerah berbasis pertumbuhan PDB mendorong belanja infrastruktur masif lewat kendaraan pembiayaan luar-anggaran.",
    noteId:
      "Pemerintah daerah di Tiongkok mengeksekusi porsi belanja publik sangat besar dengan orientasi infrastruktur keras, namun keterbatasan basis pajak daerah mendorong pembiayaan lewat LGFV dan ketergantungan penjualan tanah.",
    keyLessonId:
      "Menyeimbangkan kewenangan belanja daerah dengan basis pendapatan pajak mandiri penting agar investasi infrastruktur tidak bergeser menjadi utang tersembunyi.",
    defaultParams: {
      electoralPopulistImpulsePct: 14,
      decentralizationTransferPct: 52,
      localTaxAutonomyPct: 22,
      fiscalRuleStrictnessPct: 45,
      budgetTransparencyPct: 36,
      fiscalCouncilIndependencePct: 40,
      coalitionFragmentationIdx: 1,
      subnationalBailoutRiskPct: 68,
      bureaucracyCapacityPct: 76,
      capitalFloorMandatePct: 48,
    },
  },
  {
    id: "se_fiscal_council",
    episode: "Swedia — Dewan Fiskal Independen & Otonomi Pajak Lokal",
    shortLabel: "Swedia",
    periodLabel: "1997–2025",
    categoryTag: "Benchmark Global · Standar Emas Tata Kelola",
    subtitleId:
      "Otonomi pajak pendapatan daerah tinggi berpadu dengan dewan fiskal independen dan transparansi penuh menghasilkan layanan publik prima.",
    noteId:
      "Pemerintah kota di Swedia membiayai sebagian besar layanan kesehatan dan sekolah dari pajak daerah langsung sehingga akuntabilitas ke pemilih sangat tinggi, sementara kerangka surplus fiskal nasional diawasi ketat.",
    keyLessonId:
      "Akuntabilitas pajak lokal (PAD tinggi) ditambah transparansi audit merupakan penawar terbaik terhadap flypaper effect dan siklus populis pemilu.",
    defaultParams: {
      electoralPopulistImpulsePct: 8,
      decentralizationTransferPct: 28,
      localTaxAutonomyPct: 68,
      fiscalRuleStrictnessPct: 90,
      budgetTransparencyPct: 92,
      fiscalCouncilIndependencePct: 92,
      coalitionFragmentationIdx: 4,
      subnationalBailoutRiskPct: 5,
      bureaucracyCapacityPct: 90,
      capitalFloorMandatePct: 38,
    },
  },
];

export const DEFAULT_POLITICAL_PARAMS: PoliticalFiscalParams = {
  ...POLITICAL_CASE_STUDIES[0].defaultParams,
};

export const POLITICAL_PRESETS: PoliticalPreset[] = [
  {
    id: "election_boom",
    label: "Lonjakan Belanja Pemilu",
    description: "Dorongan populis 35%, koalisi terfragmentasi, aturan fiskal longgar 30%.",
    params: {
      electoralPopulistImpulsePct: 35,
      fiscalRuleStrictnessPct: 30,
      coalitionFragmentationIdx: 7,
      capitalFloorMandatePct: 16,
    },
  },
  {
    id: "flypaper_trap",
    label: "Jebakan Flypaper Daerah",
    description: "Transfer DAU 52% dengan PAD rendah 12%, transparansi 32%, dan risiko bailout 72%.",
    params: {
      decentralizationTransferPct: 52,
      localTaxAutonomyPct: 12,
      budgetTransparencyPct: 32,
      subnationalBailoutRiskPct: 72,
    },
  },
  {
    id: "strict_rule_audit",
    label: "Aturan Fiskal & Audit Ketat",
    description: "Aturan defisit 88%, transparansi 85%, dewan fiskal 86%, bailout 8%.",
    params: {
      fiscalRuleStrictnessPct: 88,
      budgetTransparencyPct: 85,
      fiscalCouncilIndependencePct: 86,
      subnationalBailoutRiskPct: 8,
      capitalFloorMandatePct: 42,
    },
  },
  {
    id: "recentralized",
    label: "Sentralisasi Fiskal Tinggi",
    description: "Transfer daerah dipangkas ke 14% dengan kendali pusat ketat.",
    params: {
      decentralizationTransferPct: 14,
      localTaxAutonomyPct: 15,
      fiscalRuleStrictnessPct: 80,
      bureaucracyCapacityPct: 68,
    },
  },
];

export function runPoliticalFiscalSimulation(
  params: PoliticalFiscalParams
): PoliticalFiscalResult {
  const populist = clamp(params.electoralPopulistImpulsePct / 100, 0, 0.45);
  const transfer = clamp(params.decentralizationTransferPct / 100, 0.05, 0.65);
  const localTax = clamp(params.localTaxAutonomyPct / 100, 0.04, 0.8);
  const rule = clamp(params.fiscalRuleStrictnessPct / 100, 0.05, 0.98);
  const transparency = clamp(params.budgetTransparencyPct / 100, 0.1, 0.98);
  const council = clamp(params.fiscalCouncilIndependencePct / 100, 0.05, 0.98);
  const fragmentation = clamp(params.coalitionFragmentationIdx, 1, 8);
  const bailout = clamp(params.subnationalBailoutRiskPct / 100, 0, 0.9);
  const capacity = clamp(params.bureaucracyCapacityPct / 100, 0.15, 0.98);
  const capFloor = clamp(params.capitalFloorMandatePct / 100, 0.08, 0.6);

  // Institutional discipline anchor (checks opportunistic expansion & soft budget constraint)
  const disciplineIdx =
    0.42 * rule + 0.30 * council + 0.28 * transparency;

  // Common-pool / fragmentation pressure ("voracity effect")
  const voracityPressure =
    ((fragmentation - 1) / 7) * 0.95 +
    bailout * transfer * 2.4 * (1 - 0.5 * transparency);

  // Flypaper distortion: high intergovernmental transfers without local tax accountability & audit
  const flypaperDistortionIdx = round1(
    clamp(
      18 +
        transfer * 82 * (1 - 0.55 * localTax) * (1.15 - 0.65 * transparency) +
        bailout * 24 -
        capacity * 14,
      6,
      96
    )
  );

  const timeline: ElectoralQuarterPoint[] = [];
  let publicServiceIdx = 100;
  let peakDeficitPctGdp = 0;
  let sumDeficit = 0;
  let preElectionDeficitPeak = 0;
  let earlyDeficitAvg = 0;
  let maxDemandInflation = 0;
  let sumCapitalPct = 0;
  let populistSpendPeakPct = 0;

  for (let q = 1; q <= TOTAL_QUARTERS; q++) {
    let phase = "Konsolidasi Awal";
    if (q >= 5 && q <= 8) phase = "Paruh Periode";
    else if (q >= 9 && q <= 13) phase = "Tahun Pemilu";
    else if (q >= 14) phase = "Penyesuaian Pasca-Pemilu";

    // Nordhaus-Rogoff political budget wave peaks in Q10..Q13 (pre-election -> election quarter)
    const electionWave =
      q >= 8 && q <= 14
        ? Math.exp(-Math.pow((q - 11.5) / 1.9, 2))
        : q >= 15
        ? -0.25 // post-election fiscal tightening when rule is moderate/strong
        : 0.05;

    // Populist spending surge damped by fiscal rule & transparency
    const populistSurge =
      populist * 100 * Math.max(0, electionWave) * (1.25 - 0.68 * disciplineIdx);

    const populistSpendSharePct = round1(
      clamp(
        26 +
          populist * 32 +
          populistSurge * 0.45 +
          (flypaperDistortionIdx / 100) * 14 -
          capFloor * 26 -
          transparency * 10,
        12,
        74
      )
    );
    populistSpendPeakPct = Math.max(populistSpendPeakPct, populistSpendSharePct);

    // Productive capital/infrastructure spending share crowded out during election surges unless protected by capFloor
    const capitalSpendSharePct = round1(
      clamp(
        18 +
          capFloor * 48 +
          capacity * 10 -
          populistSurge * 0.38 -
          voracityPressure * 4.5,
        8,
        58
      )
    );
    sumCapitalPct += capitalSpendSharePct;

    // Consolidated fiscal deficit (% GDP): baseline + voracity + election wave - discipline
    const rawDeficit =
      1.75 +
      voracityPressure * 1.65 +
      populistSurge * 0.14 -
      disciplineIdx * 1.45 +
      (q >= 14 ? electionWave * 1.2 * rule : 0);
    const fiscalDeficitPctGdp = round2(clamp(rawDeficit, 0.4, 8.8));

    peakDeficitPctGdp = Math.max(peakDeficitPctGdp, fiscalDeficitPctGdp);
    sumDeficit += fiscalDeficitPctGdp;
    if (q <= 4) earlyDeficitAvg += fiscalDeficitPctGdp / 4;
    if (q >= 9 && q <= 13) {
      preElectionDeficitPeak = Math.max(preElectionDeficitPeak, fiscalDeficitPctGdp);
    }

    // Demand-pull election inflation amplified when central bank/fiscal council independence is weak
    const demandInflationAddPct = round2(
      clamp(
        Math.max(0, fiscalDeficitPctGdp - 2.1) * (0.48 + 0.55 * (1 - council)) +
          populistSurge * 0.045 * (1 - 0.5 * council),
        0,
        6.8
      )
    );
    maxDemandInflation = Math.max(maxDemandInflation, demandInflationAddPct);

    // Tiebout-Oates public service quality accumulation:
    // Moderate decentralization + high capacity + transparency + local tax accountability + capital share improve services;
    // Extreme unmonitored decentralization or heavy populist crowd-out erodes service gains.
    const allocativeMatchGain =
      0.78 * Math.sin(clamp(transfer * Math.PI * 1.15, 0.15, Math.PI * 0.92)) * (0.45 + 0.75 * transparency);
    const quarterlyServiceStep =
      0.18 +
      allocativeMatchGain * 0.72 +
      localTax * 0.75 +
      capacity * 0.85 +
      (capitalSpendSharePct / 100) * 1.35 -
      (flypaperDistortionIdx / 100) * 1.15 -
      (demandInflationAddPct * 0.12);

    if (q > 1) {
      publicServiceIdx = clamp(publicServiceIdx + quarterlyServiceStep, 78, 155);
    }

    timeline.push({
      quarter: q,
      label: `K${q}`,
      phase,
      fiscalDeficitPctGdp,
      populistSpendSharePct,
      capitalSpendSharePct,
      demandInflationAddPct,
      publicServiceIdx: round1(publicServiceIdx),
    });
  }

  const avgDeficitPctGdp = round2(sumDeficit / TOTAL_QUARTERS);
  const electoralDeficitSwingPct = round2(
    Math.max(0, preElectionDeficitPeak - earlyDeficitAvg)
  );
  const endingPublicServiceIdx = timeline[timeline.length - 1].publicServiceIdx;
  const capitalSpendAvgPct = round1(sumCapitalPct / TOTAL_QUARTERS);

  // 3 Government Tiers Decomposition (Pusat, Provinsi, Kabupaten/Kota)
  const tiers: GovernmentTierOutcome[] = [
    {
      tier: "Pemerintah Pusat",
      shortTier: "Pusat",
      transferDependencePct: 0,
      flypaperDistortionIdx: round1(clamp(16 + populist * 45 - disciplineIdx * 18, 6, 65)),
      capitalRatioPct: round1(clamp(capitalSpendAvgPct + rule * 6 - populist * 14, 10, 56)),
      serviceQualityIdx: round1(clamp(endingPublicServiceIdx - 2 + council * 6, 80, 155)),
    },
    {
      tier: "Pemerintah Provinsi",
      shortTier: "Provinsi",
      transferDependencePct: round1(clamp(32 + transfer * 55 - localTax * 36, 12, 84)),
      flypaperDistortionIdx: round1(clamp(flypaperDistortionIdx * 0.85, 8, 90)),
      capitalRatioPct: round1(clamp(capitalSpendAvgPct + capFloor * 8 - bailout * 8, 10, 55)),
      serviceQualityIdx: round1(clamp(endingPublicServiceIdx + capacity * 4 - flypaperDistortionIdx * 0.08, 78, 156)),
    },
    {
      tier: "Kabupaten / Kota",
      shortTier: "Kab/Kota",
      transferDependencePct: round1(clamp(46 + transfer * 62 - localTax * 44, 16, 92)),
      flypaperDistortionIdx: round1(clamp(flypaperDistortionIdx * 1.12, 10, 98)),
      capitalRatioPct: round1(clamp(capitalSpendAvgPct - 4 + capFloor * 14 - (flypaperDistortionIdx / 100) * 12, 8, 52)),
      serviceQualityIdx: round1(clamp(endingPublicServiceIdx + localTax * 8 + transparency * 6 - flypaperDistortionIdx * 0.14, 74, 158)),
    },
  ];

  // Public Spending Efficiency Score (0-100)
  const spendingEfficiencyScore = round1(
    clamp(
      34 +
        (endingPublicServiceIdx - 100) * 1.15 +
        capitalSpendAvgPct * 0.65 +
        transparency * 18 -
        flypaperDistortionIdx * 0.36 -
        Math.max(0, peakDeficitPctGdp - 3.0) * 5.2,
      10,
      98
    )
  );

  // Governance & Fiscal Discipline Score (0-100)
  const governanceScore = round1(
    clamp(
      40 +
        disciplineIdx * 34 +
        (endingPublicServiceIdx - 100) * 0.85 -
        Math.max(0, peakDeficitPctGdp - 2.8) * 8.5 -
        electoralDeficitSwingPct * 6.5 -
        flypaperDistortionIdx * 0.22,
      8,
      98
    )
  );

  let status: GovernanceStatus;
  if (peakDeficitPctGdp >= 4.6 || bailout * transfer >= 0.26) {
    status = "Bahaya Moral & Defisit Struktural";
  } else if (electoralDeficitSwingPct >= 1.1 || maxDemandInflation >= 2.2) {
    status = "Distorsi Siklus Pemilu";
  } else if (governanceScore >= 68 && spendingEfficiencyScore >= 64) {
    status = "Disiplin & Layanan Unggul";
  } else {
    status = "Desentralisasi Berimbang";
  }

  const narrativeId =
    status === "Disiplin & Layanan Unggul"
      ? `Aturan fiskal (${params.fiscalRuleStrictnessPct}%), transparansi (${params.budgetTransparencyPct}%), dan kemandirian PAD menahan defisit puncak di ${peakDeficitPctGdp.toFixed(2)}% PDB sambil mendongkrak indeks layanan publik ke ${endingPublicServiceIdx.toFixed(1)}.`
      : status === "Bahaya Moral & Defisit Struktural"
      ? `Ekspektasi bailout daerah (${params.subnationalBailoutRiskPct}%) bersama aturan fiskal lemah mendorong defisit konsolidasi puncak ke ${peakDeficitPctGdp.toFixed(2)}% PDB dan memperparah distorsi flypaper (${flypaperDistortionIdx.toFixed(1)}/100).`
      : status === "Distorsi Siklus Pemilu"
      ? `Dorongan populis menjelang pemilu memperlebar ayunan defisit sebesar +${electoralDeficitSwingPct.toFixed(2)}% PDB dan menambah tekanan inflasi permintaan (+${maxDemandInflation.toFixed(2)}%), menggerus porsi belanja modal produktif.`
      : `Kerangka fiskal menjaga defisit puncak di ${peakDeficitPctGdp.toFixed(2)}% PDB dengan layanan publik mencapai ${endingPublicServiceIdx.toFixed(1)} serta efisiensi belanja ${spendingEfficiencyScore.toFixed(1)}/100.`;

  return {
    peakDeficitPctGdp,
    avgDeficitPctGdp,
    electoralDeficitSwingPct,
    electoralInflationAddPct: round2(maxDemandInflation),
    endingPublicServiceIdx,
    capitalSpendAvgPct,
    populistSpendPeakPct,
    flypaperDistortionIdx,
    spendingEfficiencyScore,
    governanceScore,
    status,
    timeline,
    tiers,
    narrativeId,
  };
}

/** 2D Sweep 1: Electoral Populist Impulse (%) × Fiscal Rule Strictness (%) */
export function buildElectionRuleSweep(
  params: PoliticalFiscalParams
): ElectionRuleCell[] {
  const impulses = [5, 12, 19, 26, 33, 40];
  const rules = [15, 30, 48, 64, 80, 95];
  const cells: ElectionRuleCell[] = [];

  for (const electoralPopulistImpulsePct of impulses) {
    for (const fiscalRuleStrictnessPct of rules) {
      const res = runPoliticalFiscalSimulation({
        ...params,
        electoralPopulistImpulsePct,
        fiscalRuleStrictnessPct,
      });
      cells.push({
        electoralPopulistImpulsePct,
        fiscalRuleStrictnessPct,
        peakDeficitPctGdp: res.peakDeficitPctGdp,
        electoralInflationAddPct: res.electoralInflationAddPct,
      });
    }
  }
  return cells;
}

/** 2D Sweep 2: Decentralization Transfer (%) × Budget Transparency (%) */
export function buildTransferTransparencySweep(
  params: PoliticalFiscalParams
): TransferTransparencyCell[] {
  const transfers = [10, 20, 30, 40, 50, 60];
  const transparencies = [20, 35, 50, 65, 80, 95];
  const cells: TransferTransparencyCell[] = [];

  for (const decentralizationTransferPct of transfers) {
    for (const budgetTransparencyPct of transparencies) {
      const res = runPoliticalFiscalSimulation({
        ...params,
        decentralizationTransferPct,
        budgetTransparencyPct,
      });
      cells.push({
        decentralizationTransferPct,
        budgetTransparencyPct,
        endingPublicServiceIdx: res.endingPublicServiceIdx,
        flypaperDistortionIdx: res.flypaperDistortionIdx,
      });
    }
  }
  return cells;
}

/** 1D Sweep 3: Decentralization Trade-Off Curve (5%–60% Transfers) */
export function buildDecentralizationTradeoffSweep(
  params: PoliticalFiscalParams
): DecentralizationSweepPoint[] {
  const levels = [5, 12, 20, 28, 36, 44, 52, 60];
  return levels.map((decentralizationTransferPct) => {
    const res = runPoliticalFiscalSimulation({
      ...params,
      decentralizationTransferPct,
    });
    return {
      decentralizationTransferPct,
      endingPublicServiceIdx: res.endingPublicServiceIdx,
      flypaperDistortionIdx: res.flypaperDistortionIdx,
      spendingEfficiencyScore: res.spendingEfficiencyScore,
      peakDeficitPctGdp: res.peakDeficitPctGdp,
    };
  });
}

// LocalStorage Persistence Helpers (max 6 scenarios)
function isValidScenario(item: unknown): item is SavedPoliticalScenario {
  if (!item || typeof item !== "object") return false;
  const x = item as Record<string, unknown>;
  return (
    typeof x.id === "string" &&
    typeof x.name === "string" &&
    typeof x.caseId === "string" &&
    x.params !== null &&
    typeof x.params === "object" &&
    typeof x.peakDeficitPctGdp === "number" &&
    typeof x.endingPublicServiceIdx === "number"
  );
}

export function loadSavedPoliticalScenarios(): SavedPoliticalScenario[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidScenario).slice(0, MAX_SAVED_SCENARIOS);
  } catch {
    return [];
  }
}

export function savePoliticalScenario(
  name: string,
  cs: PoliticalCaseStudy,
  params: PoliticalFiscalParams,
  result: PoliticalFiscalResult
): SavedPoliticalScenario[] {
  const existing = loadSavedPoliticalScenarios();
  const entry: SavedPoliticalScenario = {
    id: `pf_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: name.trim(),
    createdAt: new Date().toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }),
    caseId: cs.id,
    episodeLabel: cs.shortLabel,
    params: { ...params },
    peakDeficitPctGdp: result.peakDeficitPctGdp,
    endingPublicServiceIdx: result.endingPublicServiceIdx,
    flypaperDistortionIdx: result.flypaperDistortionIdx,
    governanceScore: result.governanceScore,
    status: result.status,
  };
  const next = [entry, ...existing].slice(0, MAX_SAVED_SCENARIOS);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  }
  return next;
}

export function deletePoliticalScenario(id: string): SavedPoliticalScenario[] {
  const next = loadSavedPoliticalScenarios().filter((s) => s.id !== id);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }
  return next;
}

export function clearPoliticalScenarios(): SavedPoliticalScenario[] {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  }
  return [];
}
