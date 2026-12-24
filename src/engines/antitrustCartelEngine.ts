export interface AntitrustCartelParams {
  hhiConcentrationIdx: number; // 800 - 6500 Indeks Konsentrasi Pasar awal (HHI)
  mergerDeltaHhi: number; // 0 - 2000 tambahan konsentrasi akibat rencana merger (ΔHHI)
  demandElasticityAbs: number; // 0.4 - 2.8 elastisitas harga permintaan absolut (|ε|)
  collusionIncentiveIdx: number; // 10 - 95 poin insentif kolusi & transparansi harga antar-pesaing
  entryBarrierHeight: number; // 10 - 95 poin hambatan masuk, lisensi & efek jaringan
  detectionProbabilityPct: number; // 5 - 75 % probabilitas deteksi oleh otoritas persaingan (KPPU)
  finePenaltyMultiple: number; // 1 - 20 % plafon denda kartel (% omzet tahunan)
  leniencyWhistleblowerIdx: number; // 0 - 95 poin efektivitas program pengampunan pelapor (leniency)
  mergerEfficiencySavingsPct: number; // 0 - 18 % penghematan biaya marginal akibat sinergi merger
  enforcementBudgetIdx: number; // 15 - 95 poin kapasitas investigasi & audit digital KPPU
}

export type AntitrustSystemStatus =
  | "Pasar Kompetitif & Daya Gentar Kuat"
  | "Konsentrasi Moderat & Pengawasan Aktif"
  | "Uji Merger Kritis (Trade-Off Williamson)"
  | "Kartel Stabil & Monopoli Merugikan";

export interface AntitrustSegmentBreakdown {
  segmentId:
    | "digital_platform"
    | "essential_staples"
    | "aviation_logistics"
    | "telecom_cement";
  label: string;
  description: string;
  segmentHhi: number;
  lernerMarkupPct: number;
  deadweightLossPct: number;
  structuralNote: string;
}

export interface AntitrustTimelinePoint {
  year: number;
  label: string;
  lernerMarkupPct: number;
  noEnforcementMarkupPct: number;
  consumerSurplusIdx: number;
  noEnforcementSurplusIdx: number;
  cartelSurvivalProbPct: number;
}

export interface AntitrustCartelResult {
  postMergerHhi: number;
  lernerMarkupPct: number;
  cartelSurvivalProbPct: number;
  deadweightLossPct: number;
  consumerSurplusIdx: number;
  expectedFinePct: number;
  effectiveDetectionPct: number;
  netPriceChangePct: number;
  netMergerWelfareDelta: number;
  antitrustStatus: AntitrustSystemStatus;
  segments: AntitrustSegmentBreakdown[];
  timeline: AntitrustTimelinePoint[];
  policySummary: string;
}

export interface AntitrustCaseStudy {
  id: string;
  shortLabel: string;
  episode: string;
  categoryTag: string;
  period: string;
  contextSummary: string;
  structuralLesson: string;
  defaultParams: AntitrustCartelParams;
}

export interface AntitrustPreset {
  id: string;
  label: string;
  description: string;
  params: AntitrustCartelParams;
}

export interface SavedAntitrustScenario {
  id: string;
  name: string;
  caseId: string;
  caseLabel: string;
  params: AntitrustCartelParams;
  postMergerHhi: number;
  lernerMarkupPct: number;
  cartelSurvivalProbPct: number;
  consumerSurplusIdx: number;
  antitrustStatus: AntitrustSystemStatus;
  createdAt: string;
}

export interface DeterrenceLeniencySweepPoint {
  detectionProbabilityPct: number;
  survivalStrongLeniencyPct: number;
  survivalWeakLeniencyPct: number;
  expectedFinePct: number;
}

export interface HhiLernerSweepPoint {
  hhiConcentrationIdx: number;
  lernerMarkupPct: number;
  deadweightLossPct: number;
  consumerSurplusIdx: number;
}

export interface MergerWilliamsonSweepPoint {
  mergerEfficiencySavingsPct: number;
  netPriceChangePct: number;
  netMergerWelfareDelta: number;
  consumerSurplusIdx: number;
}

const STORAGE_ANTITRUST_KEY = "ei_antitrust_cartel_scenarios_v1";

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export const DEFAULT_ANTITRUST_PARAMS: AntitrustCartelParams = {
  hhiConcentrationIdx: 2450,
  mergerDeltaHhi: 320,
  demandElasticityAbs: 1.2,
  collusionIncentiveIdx: 58,
  entryBarrierHeight: 62,
  detectionProbabilityPct: 26,
  finePenaltyMultiple: 6,
  leniencyWhistleblowerIdx: 38,
  mergerEfficiencySavingsPct: 4,
  enforcementBudgetIdx: 52,
};

export const ANTITRUST_PRESETS: AntitrustPreset[] = [
  {
    id: "competitive_leniency_strong",
    label: "Pasar Kompetitif & Leniency Aktif",
    description:
      "HHI rendah (1350), deteksi KPPU 62%, denda 14% omzet, dan program pengampunan pelapor 88 poin meruntuhkan stabilitas kartel.",
    params: {
      hhiConcentrationIdx: 1350,
      mergerDeltaHhi: 100,
      demandElasticityAbs: 1.7,
      collusionIncentiveIdx: 32,
      entryBarrierHeight: 28,
      detectionProbabilityPct: 62,
      finePenaltyMultiple: 14,
      leniencyWhistleblowerIdx: 88,
      mergerEfficiencySavingsPct: 8,
      enforcementBudgetIdx: 86,
    },
  },
  {
    id: "stable_cartel_weak_fine",
    label: "Kartel Stabil & Denda Lemah",
    description:
      "Konsentrasi tinggi (3800), insentif kolusi 84 poin, probabilitas deteksi hanya 12%, dan tanpa leniency membuat kartel langgeng dan mahal.",
    params: {
      hhiConcentrationIdx: 3800,
      mergerDeltaHhi: 450,
      demandElasticityAbs: 0.7,
      collusionIncentiveIdx: 84,
      entryBarrierHeight: 82,
      detectionProbabilityPct: 12,
      finePenaltyMultiple: 2,
      leniencyWhistleblowerIdx: 10,
      mergerEfficiencySavingsPct: 1,
      enforcementBudgetIdx: 28,
    },
  },
  {
    id: "williamson_merger_test",
    label: "Merger Besar Uji Williamson",
    description:
      "Tambahan ΔHHI 1400 pada industri skala besar berhadapan dengan penghematan biaya marginal 11% untuk menguji kesejahteraan bersih.",
    params: {
      hhiConcentrationIdx: 2300,
      mergerDeltaHhi: 1400,
      demandElasticityAbs: 1.1,
      collusionIncentiveIdx: 54,
      entryBarrierHeight: 60,
      detectionProbabilityPct: 36,
      finePenaltyMultiple: 10,
      leniencyWhistleblowerIdx: 56,
      mergerEfficiencySavingsPct: 11,
      enforcementBudgetIdx: 64,
    },
  },
  {
    id: "platform_entry_barrier",
    label: "Dominasi Platform & Hambatan Masuk",
    description:
      "HHI 4200 dan hambatan masuk 92 poin akibat efek jaringan pengunci menciptakan markup tinggi bila tidak diawasi regulasi eks-ante.",
    params: {
      hhiConcentrationIdx: 4200,
      mergerDeltaHhi: 600,
      demandElasticityAbs: 0.9,
      collusionIncentiveIdx: 72,
      entryBarrierHeight: 92,
      detectionProbabilityPct: 22,
      finePenaltyMultiple: 5,
      leniencyWhistleblowerIdx: 30,
      mergerEfficiencySavingsPct: 3,
      enforcementBudgetIdx: 45,
    },
  },
];

export const ANTITRUST_CASE_STUDIES: AntitrustCaseStudy[] = [
  {
    id: "idn_kppu_aviation_staples",
    shortLabel: "RI KPPU Pangan & Udara",
    episode: "Indonesia — Pengawasan KPPU pada Duopoli Penerbangan & Kartel Pangan",
    categoryTag: "Studi Kasus Indonesia",
    period: "2019–2025",
    contextSummary:
      "KPPU menghadapi tantangan konsentrasi tinggi pada rute penerbangan domestik serta dugaan pengaturan pasokan/harga pada komoditas pangan pokok seperti minyak goreng dan daging ayam.",
    structuralLesson:
      "Penguatan kewenangan investigasi, adopsi program leniency formal, dan denda proporsional terhadap omzet menjadi kunci memperbesar efek jera dibanding sanksi nominal tetap.",
    defaultParams: { ...DEFAULT_ANTITRUST_PARAMS },
  },
  {
    id: "idn_kppu_cement_digital",
    shortLabel: "RI Semen & Digital",
    episode: "Indonesia — Konsolidasi Semen, Telko & Akuisisi Platform Digital",
    categoryTag: "Studi Kasus Indonesia",
    period: "2018–2025",
    contextSummary:
      "Gelombang akuisisi dan konsolidasi di sektor semen, telekomunikasi seluler, serta layanan digital menuntut evaluasi ΔHHI yang cermat agar sinergi efisiensi tidak berubah menjadi dominasi harga.",
    structuralLesson:
      "Uji merger wajib menilai hambatan masuk dan potensi koordinasi harga pasca-akuisisi, bukan hanya janji penghematan biaya jangka pendek.",
    defaultParams: {
      hhiConcentrationIdx: 2850,
      mergerDeltaHhi: 760,
      demandElasticityAbs: 1.0,
      collusionIncentiveIdx: 62,
      entryBarrierHeight: 74,
      detectionProbabilityPct: 30,
      finePenaltyMultiple: 7,
      leniencyWhistleblowerIdx: 42,
      mergerEfficiencySavingsPct: 8,
      enforcementBudgetIdx: 56,
    },
  },
  {
    id: "eu_dma_leniency",
    shortLabel: "Uni Eropa DMA & Leniency",
    episode: "Uni Eropa — Digital Markets Act (DMA) & Program Leniency 10%",
    categoryTag: "Benchmark Global",
    period: "2006–2025",
    contextSummary:
      "Komisi Eropa memadukan denda kartel hingga 10% omzet global, insentif pembebasan penuh bagi pelapor pertama (leniency), serta aturan interoperabilitas bagi gatekeeper digital.",
    structuralLesson:
      "Program leniency menciptakan dilema tahanan antar-anggota kartel sehingga mendorong pembongkaran diri dari dalam jauh sebelum regulator menemukan bukti langsung.",
    defaultParams: {
      hhiConcentrationIdx: 2150,
      mergerDeltaHhi: 220,
      demandElasticityAbs: 1.5,
      collusionIncentiveIdx: 46,
      entryBarrierHeight: 54,
      detectionProbabilityPct: 58,
      finePenaltyMultiple: 12,
      leniencyWhistleblowerIdx: 88,
      mergerEfficiencySavingsPct: 6,
      enforcementBudgetIdx: 88,
    },
  },
  {
    id: "usa_ftc_doj_merger",
    shortLabel: "AS FTC/DOJ Merger 2023",
    episode: "Amerika Serikat — Pedoman Merger FTC/DOJ 2023 & Pemecahan Monopoli",
    categoryTag: "Benchmark Global",
    period: "2020–2025",
    contextSummary:
      "Pengetatan ambang batas konsentrasi HHI (1800 / ΔHHI 100) oleh FTC dan DOJ memperluas pengawasan terhadap akuisisi berantai (roll-up) serta praktik penguncian ekosistem teknologi.",
    structuralLesson:
      "Menurunkan ambang batas intervensi merger sejak dini mencegah munculnya monopoli struktural yang jauh lebih sulit dipecah di kemudian hari.",
    defaultParams: {
      hhiConcentrationIdx: 2250,
      mergerDeltaHhi: 350,
      demandElasticityAbs: 1.3,
      collusionIncentiveIdx: 50,
      entryBarrierHeight: 64,
      detectionProbabilityPct: 54,
      finePenaltyMultiple: 14,
      leniencyWhistleblowerIdx: 76,
      mergerEfficiencySavingsPct: 7,
      enforcementBudgetIdx: 90,
    },
  },
  {
    id: "jpn_jftc_bidrigging",
    shortLabel: "Jepang JFTC Anti-Dango",
    episode: "Jepang — Penegakan JFTC Melawan Kolusi Tender (Dango)",
    categoryTag: "Benchmark Global",
    period: "2005–2025",
    contextSummary:
      "Setelah reformasi Undang-Undang Antimonopoli, JFTC menggabungkan program leniency bertingkat dengan sanksi denda administratif dan ancaman pidana untuk memberantas kartel tender konstruksi.",
    structuralLesson:
      "Transparansi lelang digital bersama perlindungan pelapor berhasil meruntuhkan tradisi kolusi tender yang berlangsung puluhan tahun.",
    defaultParams: {
      hhiConcentrationIdx: 1950,
      mergerDeltaHhi: 180,
      demandElasticityAbs: 1.4,
      collusionIncentiveIdx: 56,
      entryBarrierHeight: 46,
      detectionProbabilityPct: 56,
      finePenaltyMultiple: 11,
      leniencyWhistleblowerIdx: 82,
      mergerEfficiencySavingsPct: 6,
      enforcementBudgetIdx: 80,
    },
  },
  {
    id: "kor_kftc_chaebol",
    shortLabel: "Korea KFTC & Chaebol",
    episode: "Korea Selatan — KFTC & Pengawasan Konglomerat Chaebol",
    categoryTag: "Benchmark Global",
    period: "2010–2025",
    contextSummary:
      "KFTC mengawasi kepemilikan silang, transaksi afiliasi internal, serta persaingan ritel dan digital di tengah dominasi historis kelompok konglomerat besar.",
    structuralLesson:
      "Audit digital lintas grup usaha dan kewajiban keterbukaan transaksi afiliasi menahan penyalahgunaan posisi dominan dari pasar hulu ke hilir.",
    defaultParams: {
      hhiConcentrationIdx: 2700,
      mergerDeltaHhi: 300,
      demandElasticityAbs: 1.3,
      collusionIncentiveIdx: 60,
      entryBarrierHeight: 68,
      detectionProbabilityPct: 48,
      finePenaltyMultiple: 10,
      leniencyWhistleblowerIdx: 74,
      mergerEfficiencySavingsPct: 7,
      enforcementBudgetIdx: 82,
    },
  },
];

export function runAntitrustCartelSimulation(
  rawParams: AntitrustCartelParams
): AntitrustCartelResult {
  const p: AntitrustCartelParams = {
    hhiConcentrationIdx: clamp(rawParams.hhiConcentrationIdx, 800, 6500),
    mergerDeltaHhi: clamp(rawParams.mergerDeltaHhi, 0, 2000),
    demandElasticityAbs: clamp(rawParams.demandElasticityAbs, 0.4, 2.8),
    collusionIncentiveIdx: clamp(rawParams.collusionIncentiveIdx, 10, 95),
    entryBarrierHeight: clamp(rawParams.entryBarrierHeight, 10, 95),
    detectionProbabilityPct: clamp(rawParams.detectionProbabilityPct, 5, 75),
    finePenaltyMultiple: clamp(rawParams.finePenaltyMultiple, 1, 20),
    leniencyWhistleblowerIdx: clamp(rawParams.leniencyWhistleblowerIdx, 0, 95),
    mergerEfficiencySavingsPct: clamp(
      rawParams.mergerEfficiencySavingsPct,
      0,
      18
    ),
    enforcementBudgetIdx: clamp(rawParams.enforcementBudgetIdx, 15, 95),
  };

  // 1. Post-Merger HHI Concentration
  const postMergerHhi = Math.round(
    clamp(p.hhiConcentrationIdx + p.mergerDeltaHhi, 800, 8500)
  );

  // 2. Becker-Stigler Cartel Deterrence & Leniency Whistleblower Effect
  // Enforcement budget boosts effective detection capability; leniency destabilizes cartel internally
  const effectiveDetectionPct = round1(
    clamp(
      p.detectionProbabilityPct * (0.72 + p.enforcementBudgetIdx / 185) +
        p.leniencyWhistleblowerIdx * 0.22,
      4,
      92
    )
  );

  // Expected fine as % of annual revenue
  const expectedFinePct = round2(
    clamp((effectiveDetectionPct / 100) * p.finePenaltyMultiple, 0.05, 18.0)
  );

  // Cartel Survival Probability (%) — rises with collusion incentive, entry barriers, & HHI; falls with expected fine & leniency
  const structuralCollusionPressure =
    p.collusionIncentiveIdx * 0.56 +
    p.entryBarrierHeight * 0.28 +
    Math.min(postMergerHhi, 6000) * 0.0042;
  const deterrenceForce =
    expectedFinePct * 6.8 +
    p.leniencyWhistleblowerIdx * 0.34 +
    p.enforcementBudgetIdx * 0.14;

  const cartelSurvivalProbPct = round1(
    clamp(26 + structuralCollusionPressure - deterrenceForce, 4.0, 96.0)
  );

  // 3. Lerner Markup Index: L = (HHI / 10,000) / |ε| + collusion premium + entry barrier - efficiency savings
  const baseCournotLernerPct =
    (p.hhiConcentrationIdx / 10000 / p.demandElasticityAbs) * 100;
  const postMergerCournotLernerPct =
    (postMergerHhi / 10000 / p.demandElasticityAbs) * 100;

  const collusionMarkupBonus =
    (cartelSurvivalProbPct / 100) *
    clamp(18 / Math.max(0.6, p.demandElasticityAbs), 4, 24);
  const barrierMarkupBonus = Math.max(0, p.entryBarrierHeight - 25) * 0.11;

  // Efficiency defense pass-through lowers equilibrium price pressure
  const efficiencyPassThrough = p.mergerEfficiencySavingsPct * 0.62;

  const lernerMarkupPct = round1(
    clamp(
      postMergerCournotLernerPct +
        collusionMarkupBonus +
        barrierMarkupBonus -
        efficiencyPassThrough * 0.35,
      4.5,
      68.0
    )
  );

  // 4. Williamson Merger Trade-Off: Net price change & net welfare delta
  // Upward pricing pressure from ΔHHI vs downward pass-through from marginal cost savings
  const mergerPriceLiftPct =
    (postMergerCournotLernerPct - baseCournotLernerPct) * 0.95 +
    (p.mergerDeltaHhi / 1000) * 1.45 * (p.entryBarrierHeight / 60);
  const netPriceChangePct = round1(
    clamp(mergerPriceLiftPct - efficiencyPassThrough, -12.0, 26.0)
  );

  // Harberger Deadweight Loss triangle: DWL ≈ 0.5 * |ε| * L^2 * 100 (expressed as % of sector sales)
  const deadweightLossPct = round2(
    clamp(
      0.5 * p.demandElasticityAbs * Math.pow(lernerMarkupPct / 100, 2) * 100,
      0.2,
      24.0
    )
  );

  // Net Williamson welfare change: cost savings on post-merger output minus incremental deadweight loss
  const incrementalDwlPct = Math.max(
    0,
    (Math.pow(lernerMarkupPct / 100, 2) -
      Math.pow(clamp(baseCournotLernerPct, 4, 65) / 100, 2)) *
      0.5 *
      p.demandElasticityAbs *
      100
  );
  const netMergerWelfareDelta = round2(
    clamp(p.mergerEfficiencySavingsPct * 0.58 - incrementalDwlPct, -12.0, 12.0)
  );

  // 5. Consumer Surplus Index (0-100)
  const consumerSurplusIdx = round1(
    clamp(
      96 - lernerMarkupPct * 1.08 - deadweightLossPct * 1.45 + p.mergerEfficiencySavingsPct * 0.45,
      14,
      97
    )
  );

  // 6. 4 Market Structure Segments
  const rawSegments: AntitrustSegmentBreakdown[] = [
    {
      segmentId: "digital_platform",
      label: "Platform Digital & Lokapasar",
      description:
        "Biaya marjinal rendah, efek jaringan kuat, dan risiko penguncian ekosistem (self-preferencing).",
      segmentHhi: Math.round(clamp(postMergerHhi * 1.24, 1000, 8800)),
      lernerMarkupPct: 0,
      deadweightLossPct: 0,
      structuralNote:
        "Membutuhkan aturan interoperabilitas & keterbukaan data (gaya DMA Uni Eropa).",
    },
    {
      segmentId: "essential_staples",
      label: "Pangan Pokok & Ritel Modern",
      description:
        "Permintaan sangat inelastis sehingga kartel pasokan langsung menekan daya beli rumah tangga.",
      segmentHhi: Math.round(clamp(postMergerHhi * 0.88, 900, 7200)),
      lernerMarkupPct: 0,
      deadweightLossPct: 0,
      structuralNote:
        "Sangat rentan terhadap kartel kuota/harga saat elastisitas permintaan rendah.",
    },
    {
      segmentId: "aviation_logistics",
      label: "Penerbangan Domestik & Logistik",
      description:
        "Kapasitas terbatas dan biaya masuk tinggi mendorong struktur duopoli/oligopoli rute.",
      segmentHhi: Math.round(clamp(postMergerHhi * 1.18, 1100, 8600)),
      lernerMarkupPct: 0,
      deadweightLossPct: 0,
      structuralNote:
        "Transparansi tarif real-time memperbesar insentif koordinasi implisit antar-maskapai.",
    },
    {
      segmentId: "telecom_cement",
      label: "Telekomunikasi, Semen & Bahan Dasar",
      description:
        "Investasi modal padat karya/skala besar dengan risiko gelombang merger horizontal.",
      segmentHhi: Math.round(clamp(postMergerHhi * 1.08, 1000, 8200)),
      lernerMarkupPct: 0,
      deadweightLossPct: 0,
      structuralNote:
        "Uji efisiensi merger Williamson menentukan apakah konsolidasi menurunkan biaya unit.",
    },
  ];

  const segments: AntitrustSegmentBreakdown[] = rawSegments.map((seg) => {
    const segElasticity =
      seg.segmentId === "essential_staples"
        ? Math.max(0.45, p.demandElasticityAbs * 0.7)
        : seg.segmentId === "digital_platform"
        ? Math.max(0.55, p.demandElasticityAbs * 0.85)
        : p.demandElasticityAbs;
    const segMarkup = round1(
      clamp(
        (seg.segmentHhi / 10000 / segElasticity) * 100 +
          collusionMarkupBonus * 0.88 +
          barrierMarkupBonus * 0.65 -
          efficiencyPassThrough * 0.25,
        5.0,
        74.0
      )
    );
    const segDwl = round2(
      clamp(0.5 * segElasticity * Math.pow(segMarkup / 100, 2) * 100, 0.25, 26.0)
    );
    return {
      ...seg,
      lernerMarkupPct: segMarkup,
      deadweightLossPct: segDwl,
    };
  });

  // 7. 10-Year Dynamic Trajectory (Active Enforcement vs No-Enforcement Cartel Drift)
  const timeline: AntitrustTimelinePoint[] = [];
  for (let y = 1; y <= 10; y++) {
    const tNorm = (y - 1) / 9;
    const enforcementGain =
      tNorm *
      ((p.enforcementBudgetIdx - 35) * 0.09 +
        (p.leniencyWhistleblowerIdx - 30) * 0.08 +
        expectedFinePct * 0.35);
    const activeMarkup = round1(
      clamp(lernerMarkupPct - enforcementGain, 4.0, 70.0)
    );
    const activeSurvival = round1(
      clamp(cartelSurvivalProbPct - enforcementGain * 2.1, 3.0, 96.0)
    );
    const activeSurplus = round1(
      clamp(consumerSurplusIdx + enforcementGain * 1.15, 14, 98)
    );

    const noEnfMarkup = round1(
      clamp(lernerMarkupPct + 3.5 + tNorm * 11.5, 10, 76)
    );
    const noEnfSurplus = round1(
      clamp(consumerSurplusIdx - 4.0 - tNorm * 13.0, 10, 88)
    );

    timeline.push({
      year: y,
      label: `Thn ${y}`,
      lernerMarkupPct: activeMarkup,
      noEnforcementMarkupPct: noEnfMarkup,
      consumerSurplusIdx: activeSurplus,
      noEnforcementSurplusIdx: noEnfSurplus,
      cartelSurvivalProbPct: activeSurvival,
    });
  }

  // 8. Antitrust Status Classification
  let antitrustStatus: AntitrustSystemStatus;
  if (
    cartelSurvivalProbPct <= 24 &&
    lernerMarkupPct <= 22 &&
    postMergerHhi <= 2200
  ) {
    antitrustStatus = "Pasar Kompetitif & Daya Gentar Kuat";
  } else if (
    p.mergerDeltaHhi >= 800 &&
    p.mergerEfficiencySavingsPct >= 6
  ) {
    antitrustStatus = "Uji Merger Kritis (Trade-Off Williamson)";
  } else if (
    cartelSurvivalProbPct >= 56 ||
    lernerMarkupPct >= 38 ||
    postMergerHhi >= 3600
  ) {
    antitrustStatus = "Kartel Stabil & Monopoli Merugikan";
  } else {
    antitrustStatus = "Konsentrasi Moderat & Pengawasan Aktif";
  }

  let policySummary: string;
  if (antitrustStatus === "Pasar Kompetitif & Daya Gentar Kuat") {
    policySummary =
      "Konsentrasi pasar rendah yang dipadukan dengan deteksi digital, denda proporsional omzet, dan program leniency efektif mencegah terbentuknya kartel serta menjaga surplus konsumen tinggi.";
  } else if (antitrustStatus === "Konsentrasi Moderat & Pengawasan Aktif") {
    policySummary =
      "Struktur pasar terkonsentrasi moderat; pengawasan merger dan penguatan insentif pelapor masih diperlukan agar harga tidak merangkak naik saat guncangan permintaan.";
  } else if (antitrustStatus === "Uji Merger Kritis (Trade-Off Williamson)") {
    policySummary =
      "Usulan merger besar memicu lonjakan ΔHHI signifikan, tetapi menghasilkan efisiensi biaya marginal yang perlu diuji apakah benar menurunkan harga konsumen bersih.";
  } else {
    policySummary =
      "Kombinasi HHI tinggi, hambatan masuk kuat, dan lemahnya daya gentar denda memungkinkan kartel bertahan stabil serta menciptakan kerugian bobot mati besar bagi masyarakat.";
  }

  return {
    postMergerHhi,
    lernerMarkupPct,
    cartelSurvivalProbPct,
    deadweightLossPct,
    consumerSurplusIdx,
    expectedFinePct,
    effectiveDetectionPct,
    netPriceChangePct,
    netMergerWelfareDelta,
    antitrustStatus,
    segments,
    timeline,
    policySummary,
  };
}

export function buildDeterrenceLeniencySweep(
  baseParams: AntitrustCartelParams
): DeterrenceLeniencySweepPoint[] {
  const detections = [5, 15, 25, 35, 45, 55, 65, 75];
  return detections.map((det) => {
    const simStrong = runAntitrustCartelSimulation({
      ...baseParams,
      detectionProbabilityPct: det,
      leniencyWhistleblowerIdx: 85,
    });
    const simWeak = runAntitrustCartelSimulation({
      ...baseParams,
      detectionProbabilityPct: det,
      leniencyWhistleblowerIdx: 10,
    });
    return {
      detectionProbabilityPct: det,
      survivalStrongLeniencyPct: simStrong.cartelSurvivalProbPct,
      survivalWeakLeniencyPct: simWeak.cartelSurvivalProbPct,
      expectedFinePct: simStrong.expectedFinePct,
    };
  });
}

export function buildHhiLernerSweep(
  baseParams: AntitrustCartelParams
): HhiLernerSweepPoint[] {
  const hhis = [800, 1500, 2200, 3000, 3800, 4600, 5500, 6500];
  return hhis.map((hhi) => {
    const sim = runAntitrustCartelSimulation({
      ...baseParams,
      hhiConcentrationIdx: hhi,
    });
    return {
      hhiConcentrationIdx: hhi,
      lernerMarkupPct: sim.lernerMarkupPct,
      deadweightLossPct: sim.deadweightLossPct,
      consumerSurplusIdx: sim.consumerSurplusIdx,
    };
  });
}

export function buildMergerWilliamsonSweep(
  baseParams: AntitrustCartelParams
): MergerWilliamsonSweepPoint[] {
  const savings = [0, 3, 6, 9, 12, 15, 18];
  return savings.map((sav) => {
    const sim = runAntitrustCartelSimulation({
      ...baseParams,
      mergerEfficiencySavingsPct: sav,
    });
    return {
      mergerEfficiencySavingsPct: sav,
      netPriceChangePct: sim.netPriceChangePct,
      netMergerWelfareDelta: sim.netMergerWelfareDelta,
      consumerSurplusIdx: sim.consumerSurplusIdx,
    };
  });
}

export function loadSavedAntitrustScenarios(): SavedAntitrustScenario[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_ANTITRUST_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveAntitrustScenario(
  name: string,
  activeCase: AntitrustCaseStudy,
  params: AntitrustCartelParams,
  result: AntitrustCartelResult
): SavedAntitrustScenario[] {
  const existing = loadSavedAntitrustScenarios();
  const nextItem: SavedAntitrustScenario = {
    id: `antitrust_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name,
    caseId: activeCase.id,
    caseLabel: activeCase.shortLabel,
    params: { ...params },
    postMergerHhi: result.postMergerHhi,
    lernerMarkupPct: result.lernerMarkupPct,
    cartelSurvivalProbPct: result.cartelSurvivalProbPct,
    consumerSurplusIdx: result.consumerSurplusIdx,
    antitrustStatus: result.antitrustStatus,
    createdAt: new Date().toISOString(),
  };
  const updated = [nextItem, ...existing].slice(0, 6);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(
        STORAGE_ANTITRUST_KEY,
        JSON.stringify(updated)
      );
    } catch {
      // ignore storage quota errors
    }
  }
  return updated;
}

export function deleteAntitrustScenario(id: string): SavedAntitrustScenario[] {
  const next = loadSavedAntitrustScenarios().filter((s) => s.id !== id);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_ANTITRUST_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }
  return next;
}

export function clearAntitrustScenarios(): SavedAntitrustScenario[] {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(STORAGE_ANTITRUST_KEY);
    } catch {
      // ignore storage errors
    }
  }
  return [];
}
