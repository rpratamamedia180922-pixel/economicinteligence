export type SupplyChainResilienceStatus =
  | "Tangguh"
  | "Waspada"
  | "Rentan"
  | "Disrupsi Kritis";

export interface SupplyChainParams {
  /** Raw material export restriction / export duty intensity (0–100%) */
  rawExportRestrictionPct: number;
  /** Downstream smelter & industrial capex/tax subsidy (0–40%) */
  downstreamSubsidyPct: number;
  /** Domestic local content / TKDN requirement (15–90%) */
  localContentTargetPct: number;
  /** Leontief inter-sectoral linkage density multiplier (0.5–1.5) */
  linkageDensity: number;
  /** Elasticity of supplier substitution across global inputs (0.2–2.5) */
  substitutionElasticity: number;
  /** Dependency on imported capital goods & critical tech (10–85%) */
  foreignTechDependencyPct: number;
  /** Global maritime shipping / logistics shock (% cost surcharge) */
  shippingShockPct: number;
  /** Destination market tariff / CBAM / trade barrier (%) */
  destinationTariffPct: number;
  /** Domestic energy & wage cost competitiveness index (-15 to +25%) */
  domesticCostAdvantagePct: number;
}

export interface SupplyChainCaseStudy {
  id: string;
  ecosystem: string;
  shortLabel: string;
  periodLabel: string;
  categoryTag: string;
  subtitleId: string;
  noteId: string;
  keyLessonId: string;
  defaultParams: SupplyChainParams;
}

export interface ValueChainStagePoint {
  stage: string;
  shortStage: string;
  baselineDvaSharePct: number;
  policyDvaSharePct: number;
  policyFvaSharePct: number;
  smileValueIndex: number;
  baselineValueIndex: number;
}

export interface SupplyShockQuarterPoint {
  quarter: number;
  label: string;
  upstreamOutputIdx: number;
  downstreamOutputIdx: number;
  netValueAddedExportIdx: number;
  inputCostPressurePct: number;
  bottleneckIndex: number;
  capacityUtilizationPct: number;
}

export interface SupplyChainResult {
  leontiefMultiplier: number;
  dvaSharePct: number;
  fvaSharePct: number;
  baselineDvaSharePct: number;
  dvaIndex: number;
  costInflationPct: number;
  bottleneckRiskScore: number;
  resilienceStatus: SupplyChainResilienceStatus;
  netFiscalBalanceIdx: number;
  netTradeBalanceIdx: number;
  smileStages: ValueChainStagePoint[];
  timeline: SupplyShockQuarterPoint[];
  narrativeId: string;
}

export interface RestrictionElasticityCell {
  rawExportRestrictionPct: number;
  substitutionElasticity: number;
  dvaSharePct: number;
  costInflationPct: number;
  bottleneckRiskScore: number;
}

export interface TkdnTechCell {
  localContentTargetPct: number;
  foreignTechDependencyPct: number;
  costInflationPct: number;
  netTradeBalanceIdx: number;
  dvaSharePct: number;
}

export interface TariffSweepPoint {
  destinationTariffPct: number;
  netTradeBalanceIdx: number;
  dvaIndex: number;
  bottleneckRiskScore: number;
  costInflationPct: number;
}

export interface SupplyChainPreset {
  id: string;
  label: string;
  description: string;
  params: Partial<SupplyChainParams>;
}

export interface SavedSupplyChainScenario {
  id: string;
  name: string;
  createdAt: string;
  caseId: string;
  ecosystemLabel: string;
  params: SupplyChainParams;
  dvaSharePct: number;
  leontiefMultiplier: number;
  costInflationPct: number;
  bottleneckRiskScore: number;
  resilienceStatus: SupplyChainResilienceStatus;
}

const STORAGE_KEY = "ei_supply_chain_downstream_scenarios_v1";
const MAX_SAVED_SCENARIOS = 6;
const QUARTERS = 24;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

function round2(v: number): number {
  return Math.round(v * 100) / 100;
}

/** Solves 4x4 Leontief system (I - A) * x = y via Gaussian elimination */
export function solveLeontief4x4(A: number[][], y: number[]): number[] {
  const n = 4;
  const M = A.map((row, i) => [
    ...row.map((val, j) => (i === j ? 1 - val : -val)),
    y[i],
  ]);

  for (let col = 0; col < n; col++) {
    let maxRow = col;
    for (let r = col + 1; r < n; r++) {
      if (Math.abs(M[r][col]) > Math.abs(M[maxRow][col])) {
        maxRow = r;
      }
    }
    const tmp = M[col];
    M[col] = M[maxRow];
    M[maxRow] = tmp;

    const pivot = Math.abs(M[col][col]) < 1e-8 ? 1e-8 : M[col][col];
    for (let j = col; j <= n; j++) {
      M[col][j] /= pivot;
    }

    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const factor = M[r][col];
      for (let j = col; j <= n; j++) {
        M[r][j] -= factor * M[col][j];
      }
    }
  }

  return M.map((row) => row[n]);
}

export const SUPPLY_CHAIN_CASE_STUDIES: SupplyChainCaseStudy[] = [
  {
    id: "id_nickel_ev",
    ecosystem: "Hilirisasi Nikel & Baterai EV Indonesia",
    shortLabel: "Nikel & EV RI",
    periodLabel: "2020–2030",
    categoryTag: "Kasus RI · Larangan Ekspor Hulu",
    subtitleId:
      "Pelarangan ekspor bijih nikel memicu lonjakan smelter NPI/MHP menuju prekursor baterai kendaraan listrik.",
    noteId:
      "Larangan ekspor bijih nikel berhasil memindahkan nilai tambah dari bijih mentah menuju feronikel dan prekursor MHP. Namun ketergantungan pada mesin smelter, teknologi katoda impor, serta sensitivitas tarif/subsidi negara tujuan (IRA AS & Uni Eropa) tetap menentukan net surplus jangka panjang.",
    keyLessonId:
      "Restriksi ekspor mengakselerasi DVA dan pengganda Leontief domestik, tetapi membutuhkan lompatan ke hilir baterai penuh agar tidak terjebak pada produk antara padat energi.",
    defaultParams: {
      rawExportRestrictionPct: 95,
      downstreamSubsidyPct: 18,
      localContentTargetPct: 50,
      linkageDensity: 1.15,
      substitutionElasticity: 0.95,
      foreignTechDependencyPct: 58,
      shippingShockPct: 8,
      destinationTariffPct: 10,
      domesticCostAdvantagePct: 14,
    },
  },
  {
    id: "id_palm_b35",
    ecosystem: "Hilirisasi Sawit, Oleokimia & Biodiesel B35/B40 RI",
    shortLabel: "Sawit & B35 RI",
    periodLabel: "2015–2026",
    categoryTag: "Kasus RI · Pungutan Ekspor Progresif",
    subtitleId:
      "Bea & pungutan ekspor CPO mendanai mandatori biodiesel domestik serta memperdalam industri oleokimia.",
    noteId:
      "Berbeda dengan larangan total, instrumen pungutan ekspor progresif menjaga kelenturan pasokan sambil mensubsidi selisih harga biodiesel FAME. Ketergantungan teknologi impor relatif rendah karena keahlian proses minyak nabati matang di dalam negeri.",
    keyLessonId:
      "Pajak ekspor moderat yang didaur ulang ke insentif hilir mampu menaikkan TKDN secara organik dengan risiko bottleneck pasokan yang lebih terkendali.",
    defaultParams: {
      rawExportRestrictionPct: 45,
      downstreamSubsidyPct: 20,
      localContentTargetPct: 78,
      linkageDensity: 1.28,
      substitutionElasticity: 1.45,
      foreignTechDependencyPct: 24,
      shippingShockPct: 6,
      destinationTariffPct: 8,
      domesticCostAdvantagePct: 18,
    },
  },
  {
    id: "vn_mx_nearshoring",
    ecosystem: "Relokasi Nearshoring Elektronik (Vietnam & Meksiko)",
    shortLabel: "Nearshoring VN/MX",
    periodLabel: "2019–2026",
    categoryTag: "Benchmark Global · China+1",
    subtitleId:
      "Mengintegrasikan komponen impor berbiaya rendah untuk merakit produk akhir ke pasar AS dan Eropa.",
    noteId:
      "Vietnam dan Meksiko memilih keterbukaan input antara impor (FVA tinggi) demi mengejar volume perakitan akhir bebas tarif di pasar negara maju. Nilai tambah domestik per unit awalnya moderat sebelum ekosistem pemasok tier-2 bertumbuh.",
    keyLessonId:
      "Keterbukaan komponen impor dan tarif rendah memaksimalkan kecepatan integrasi rantai pasok global sebelum memperdalam TKDN secara bertahap.",
    defaultParams: {
      rawExportRestrictionPct: 5,
      downstreamSubsidyPct: 14,
      localContentTargetPct: 35,
      linkageDensity: 0.95,
      substitutionElasticity: 1.75,
      foreignTechDependencyPct: 66,
      shippingShockPct: 5,
      destinationTariffPct: 3,
      domesticCostAdvantagePct: 16,
    },
  },
  {
    id: "tw_chips_act",
    ecosystem: "Semikonduktor Kritis (Taiwan / US CHIPS Act)",
    shortLabel: "Semikonduktor",
    periodLabel: "2021–2028",
    categoryTag: "Benchmark Global · Chokepoint Teknologi",
    subtitleId:
      "Konsentrasi ekstrem litografi & fabrikasi wafer memicu subsidi reshoring masif di AS dan Eropa.",
    noteId:
      "Pada industri semikonduktor maju, elastisitas substitusi pemasok sangat rendah (0,35) sehingga gangguan kecil atau pembatasan ekspor menciptakan bottleneck biaya global yang tajam dan membutuhkan subsidi puluhan miliar dolar untuk membangun kapasitas pengganti.",
    keyLessonId:
      "Ketika elastisitas substitusi sangat rendah dan ketergantungan teknologi ekstrem, lokalisasi paksa menimbulkan lonjakan biaya modal yang tinggi.",
    defaultParams: {
      rawExportRestrictionPct: 35,
      downstreamSubsidyPct: 30,
      localContentTargetPct: 60,
      linkageDensity: 1.32,
      substitutionElasticity: 0.35,
      foreignTechDependencyPct: 78,
      shippingShockPct: 10,
      destinationTariffPct: 18,
      domesticCostAdvantagePct: -4,
    },
  },
  {
    id: "red_sea_shock",
    ecosystem: "Krisis Logistik Maritim (Laut Merah & Terusan)",
    shortLabel: "Kejutan Maritim",
    periodLabel: "2021–2025",
    categoryTag: "Benchmark Global · Disrupsi Pengapalan",
    subtitleId:
      "Lonjakan tarif kontainer dan penundaan rute memukul rantai pasok manufaktur just-in-time.",
    noteId:
      "Guncangan ongkos kirim 35% dan perpanjangan waktu tempuh kapal menaikkan harga input antara impor serta menguji daya tahan stok penyangga industri perakitan yang mengandalkan komponen lintas benua.",
    keyLessonId:
      "Kejutan logistik maritim memukul industri ber-FVA tinggi jauh lebih keras dibandingkan rantai pasok yang memiliki basis pasokan regional.",
    defaultParams: {
      rawExportRestrictionPct: 15,
      downstreamSubsidyPct: 8,
      localContentTargetPct: 45,
      linkageDensity: 1.1,
      substitutionElasticity: 0.7,
      foreignTechDependencyPct: 62,
      shippingShockPct: 38,
      destinationTariffPct: 8,
      domesticCostAdvantagePct: 4,
    },
  },
  {
    id: "cn_battery_cluster",
    ecosystem: "Klaster Vertikal Baterai & Mineral Kritis Tiongkok",
    shortLabel: "Klaster Tiongkok",
    periodLabel: "2016–2026",
    categoryTag: "Benchmark Global · Integrasi Vertikal",
    subtitleId:
      "Kepadatan keterkaitan Input–Output dari pemurnian hingga sel baterai menurunkan biaya unit global.",
    noteId:
      "Integrasi penuh mulai dari pemrosesan mineral, produksi katoda/anoda, elektrolit, hingga perakitan sel baterai menciptakan pengganda Leontief dan DVA sangat tinggi sekaligus ketahanan terhadap guncangan pemasok luar.",
    keyLessonId:
      "Kedalaman klaster industri tier-1 hingga tier-3 memaksimalkan kurva senyum nilai tambah tanpa mengorbankan efisiensi biaya.",
    defaultParams: {
      rawExportRestrictionPct: 40,
      downstreamSubsidyPct: 24,
      localContentTargetPct: 84,
      linkageDensity: 1.42,
      substitutionElasticity: 1.6,
      foreignTechDependencyPct: 20,
      shippingShockPct: 5,
      destinationTariffPct: 22,
      domesticCostAdvantagePct: 15,
    },
  },
];

export const DEFAULT_SUPPLY_CHAIN_PARAMS: SupplyChainParams = {
  ...SUPPLY_CHAIN_CASE_STUDIES[0].defaultParams,
};

export const SUPPLY_CHAIN_PRESETS: SupplyChainPreset[] = [
  {
    id: "raw_export_ban",
    label: "Larangan Ekspor 100%",
    description: "Menghentikan ekspor bahan mentah total disertai insentif smelter.",
    params: {
      rawExportRestrictionPct: 100,
      downstreamSubsidyPct: 22,
      localContentTargetPct: 55,
    },
  },
  {
    id: "smart_upgrading",
    label: "Hilirisasi Terkalibrasi",
    description: "Bea keluar moderat 45%, subsidi R&D, dan diversifikasi pemasok.",
    params: {
      rawExportRestrictionPct: 45,
      downstreamSubsidyPct: 20,
      substitutionElasticity: 1.5,
      foreignTechDependencyPct: 35,
      localContentTargetPct: 65,
    },
  },
  {
    id: "tariff_war_shock",
    label: "Perang Tarif & Maritim",
    description: "Tarif pasar tujuan 35% ditambah lonjakan ongkos kirim 30%.",
    params: {
      destinationTariffPct: 35,
      shippingShockPct: 30,
      substitutionElasticity: 0.75,
    },
  },
  {
    id: "forced_tkdn",
    label: "TKDN Ketat Tanpa Teknologi",
    description: "Kewajiban TKDN 85% di tengah ketergantungan teknologi impor 75%.",
    params: {
      localContentTargetPct: 85,
      foreignTechDependencyPct: 75,
      substitutionElasticity: 0.45,
    },
  },
];

export function runSupplyChainSimulation(
  params: SupplyChainParams
): SupplyChainResult {
  const rest = clamp(params.rawExportRestrictionPct / 100, 0, 1);
  const sub = clamp(params.downstreamSubsidyPct / 100, 0, 0.5);
  const tkdn = clamp(params.localContentTargetPct / 100, 0.1, 0.95);
  const link = clamp(params.linkageDensity, 0.4, 1.6);
  const elast = clamp(params.substitutionElasticity, 0.15, 2.8);
  const fTech = clamp(params.foreignTechDependencyPct / 100, 0.05, 0.9);
  const ship = clamp(params.shippingShockPct / 100, 0, 0.6);
  const tariff = clamp(params.destinationTariffPct / 100, 0, 0.6);

  // Build 4x4 domestic technical coefficient matrix A (Upstream, Smelter, Component, Final Assembly)
  // Higher linkageDensity, domestic upgrade (restriction + subsidy), and TKDN deepen domestic linkages;
  // high foreignTechDependency leaks intermediate demand abroad.
  const domDeepen =
    (0.55 + 0.35 * rest + 0.45 * sub + 0.28 * tkdn) * (1 - 0.38 * fTech);
  const s = clamp(0.18 * link * domDeepen, 0.04, 0.36);

  const A: number[][] = [
    [0.08 * link, s * 1.15, s * 0.42, s * 0.15], // Upstream flows into Smelter & Component
    [0.04 * link, 0.10 * link, s * 1.22, s * 0.48], // Smelter flows into Component & Final
    [0.03 * link, 0.07 * link, 0.11 * link, s * 1.30], // Component flows into Final
    [0.02 * link, 0.04 * link, 0.06 * link, 0.08 * link], // Final feedback
  ];

  // Final demand vector weighted toward downstream when export ban + subsidy redirect ore domestically
  const y: number[] = [
    Math.max(0.15, 1.05 - 0.72 * rest),
    0.45 + 0.55 * rest + 0.65 * sub,
    0.35 + 0.48 * rest + 0.85 * sub + 0.25 * tkdn,
    0.40 + 0.38 * rest + 0.90 * sub - 0.35 * tariff,
  ];
  const ySum = y.reduce((a, b) => a + b, 0);
  const yNorm = y.map((v) => v / Math.max(0.5, ySum));

  const x = solveLeontief4x4(A, yNorm);
  const leontiefMultiplier = round2(clamp(x.reduce((a, b) => a + b, 0), 1.05, 3.6));

  // Domestic Value Added (DVA) vs Foreign Value Added (FVA)
  const baselineDvaSharePct = 36.5;
  const upgradeGain =
    26 * Math.pow(rest, 0.78) +
    22 * sub +
    15 * (tkdn - 0.35) +
    7 * (link - 1.0);
  const importLeakagePenalty =
    28 * fTech * (0.65 + 0.35 * (1 / Math.max(0.4, elast))) + 6 * ship;

  const dvaSharePct = round1(
    clamp(baselineDvaSharePct + upgradeGain - importLeakagePenalty, 18, 92)
  );
  const fvaSharePct = round1(100 - dvaSharePct);

  // Value-chain Smile Curve decomposition across 5 functional nodes
  const stageBase = [
    { stage: "R&D & Teknologi Inti", shortStage: "R&D", baseDva: 24, baseSmile: 82 },
    { stage: "Ekstraksi Hulu", shortStage: "Hulu", baseDva: 74, baseSmile: 42 },
    { stage: "Smelter & Antara", shortStage: "Smelter", baseDva: 34, baseSmile: 34 },
    { stage: "Komponen & Perakitan", shortStage: "Komponen", baseDva: 28, baseSmile: 30 },
    { stage: "Merek & Pasar Akhir", shortStage: "Pasar Akhir", baseDva: 22, baseSmile: 78 },
  ];

  const smileStages: ValueChainStagePoint[] = stageBase.map((st, idx) => {
    let shift = 0;
    if (idx === 0) shift = (1 - fTech) * 28 + 12 * sub - 10 * fTech;
    if (idx === 1) shift = 10 * rest - 6 * (1 - tkdn);
    if (idx === 2) shift = 34 * rest + 18 * sub - 14 * fTech;
    if (idx === 3) shift = 22 * tkdn + 24 * sub - 16 * fTech;
    if (idx === 4) shift = 16 * sub + 10 * tkdn - 18 * tariff - 8 * ship;

    const policyDva = round1(clamp(st.baseDva + shift, 10, 95));
    const smileBoost =
      idx === 2 || idx === 3
        ? 14 * rest + 18 * sub - 10 * fTech
        : idx === 0
        ? 12 * (1 - fTech)
        : idx === 4
        ? 8 * sub - 12 * tariff
        : 4 * rest;

    return {
      stage: st.stage,
      shortStage: st.shortStage,
      baselineDvaSharePct: st.baseDva,
      policyDvaSharePct: policyDva,
      policyFvaSharePct: round1(100 - policyDva),
      smileValueIndex: round1(clamp(st.baseSmile + smileBoost, 18, 125)),
      baselineValueIndex: st.baseSmile,
    };
  });

  // Input cost pressure & bottleneck score
  // Low substitution elasticity amplifies shocks from shipping, restriction, and forced TKDN with high foreign tech dependency
  const inelasticAmplifier = 1 / Math.pow(elast, 0.72);
  const forcedTkdnMismatch = Math.max(0, tkdn - (1 - fTech)) * 42;
  const costInflationPct = round1(
    clamp(
      (16 * ship + 11 * Math.pow(rest, 1.35) + forcedTkdnMismatch) *
        inelasticAmplifier +
        14 * tariff -
        0.45 * params.domesticCostAdvantagePct -
        8 * sub,
      -5,
      65
    )
  );

  const bottleneckRiskScore = round1(
    clamp(
      18 +
        24 * (1 - clamp(elast / 2.2, 0, 1)) +
        26 * fTech +
        28 * ship +
        18 * Math.max(0, rest - 0.55) +
        0.5 * forcedTkdnMismatch -
        14 * sub,
      5,
      98
    )
  );

  let resilienceStatus: SupplyChainResilienceStatus;
  if (bottleneckRiskScore >= 72) {
    resilienceStatus = "Disrupsi Kritis";
  } else if (bottleneckRiskScore >= 52) {
    resilienceStatus = "Rentan";
  } else if (bottleneckRiskScore >= 34) {
    resilienceStatus = "Waspada";
  } else {
    resilienceStatus = "Tangguh";
  }

  // 24-Quarter shock transmission & downstream smelter/factory build-out (J-curve dynamics)
  const timeline: SupplyShockQuarterPoint[] = [];
  let sumExportIdx = 0;

  for (let q = 1; q <= QUARTERS; q++) {
    // Smelter & component capacity ramps up over ~8-14 quarters (time-to-build lag)
    const buildRamp = 1 / (1 + Math.exp(-0.45 * (q - 7.5)));
    // Shipping / immediate shock peaks early then eases partially via re-routing
    const shockDecay = q <= 6 ? 1.0 : Math.max(0.38, 1 - (q - 6) * 0.038);

    // Upstream raw exports drop initially under export ban, while domestic input absorption recovers
    const upstreamOutputIdx = round1(
      clamp(
        100 -
          36 * rest * (1 - 0.72 * buildRamp) -
          12 * ship * shockDecay +
          10 * sub * buildRamp,
        35,
        145
      )
    );

    // Downstream output grows strongly as new smelters/factories come online, dampened by tariffs & high cost
    const downstreamTarget =
      100 +
      46 * rest +
      62 * sub +
      18 * (link - 1) -
      38 * tariff -
      0.55 * Math.max(0, costInflationPct) -
      14 * ship * shockDecay;
    const downstreamOutputIdx = round1(
      clamp(96 + (downstreamTarget - 96) * buildRamp, 50, 210)
    );

    const bottleneckQ = round1(
      clamp(
        bottleneckRiskScore * (0.65 + 0.45 * shockDecay) * (1 - 0.25 * buildRamp),
        5,
        98
      )
    );

    const costPressureQ = round1(
      clamp(costInflationPct * (0.55 + 0.65 * shockDecay) * (1 - 0.18 * buildRamp), -6, 70)
    );

    const capacityUtilizationPct = round1(
      clamp(
        82 -
          0.35 * bottleneckQ +
          12 * buildRamp -
          14 * tariff * buildRamp,
        38,
        96
      )
    );

    // Value-added export index exhibits J-curve: temporary dip during transition before rising
    const netValueAddedExportIdx = round1(
      clamp(
        (0.35 * upstreamOutputIdx + 0.65 * downstreamOutputIdx) *
          (0.65 + 0.55 * (dvaSharePct / 100)) *
          (1 - 0.35 * tariff),
        35,
        220
      )
    );
    sumExportIdx += netValueAddedExportIdx;

    timeline.push({
      quarter: q,
      label: `Q${q}`,
      upstreamOutputIdx,
      downstreamOutputIdx,
      netValueAddedExportIdx,
      inputCostPressurePct: costPressureQ,
      bottleneckIndex: bottleneckQ,
      capacityUtilizationPct,
    });
  }

  const last = timeline[timeline.length - 1];
  const dvaIndex = round1((dvaSharePct / 100) * last.netValueAddedExportIdx);

  // Net fiscal impact: export duty revenue (peaks at moderate restriction, falls to 0 at 100% ban) + downstream tax base - subsidies
  const exportDutyRevenue = 18 * rest * (1 - 0.88 * rest);
  const downstreamCorporateTax = 0.08 * Math.max(0, last.downstreamOutputIdx - 90);
  const subsidyCost = 28 * sub;
  const netFiscalBalanceIdx = round1(
    exportDutyRevenue + downstreamCorporateTax - subsidyCost
  );

  // Net trade balance index
  const netTradeBalanceIdx = round1(
    (sumExportIdx / QUARTERS - 100) * 0.45 +
      (dvaSharePct - baselineDvaSharePct) * 0.32 -
      18 * tariff -
      14 * fTech * (1 - 0.4 * tkdn)
  );

  const upgradeMsg =
    dvaSharePct >= 58
      ? `Hilirisasi dan keterkaitan Leontief (${leontiefMultiplier.toFixed(2)}x) mengangkat pangsa Nilai Tambah Domestik (DVA) ke ${dvaSharePct.toFixed(1)}%.`
      : `Pangsa DVA tertahan di ${dvaSharePct.toFixed(1)}% karena kebocoran komponen dan teknologi impor (${params.foreignTechDependencyPct}%).`;

  const bottleneckMsg =
    bottleneckRiskScore >= 52
      ? `Risiko bottleneck berstatus ${resilienceStatus} (${bottleneckRiskScore.toFixed(0)}/100) akibat elastisitas substitusi rendah (${params.substitutionElasticity.toFixed(2)}) atau tekanan logistik/TKDN.`
      : `Ketahanan rantai pasok terjaga pada status ${resilienceStatus} (${bottleneckRiskScore.toFixed(0)}/100) dengan tekanan biaya produk akhir ${costInflationPct >= 0 ? "+" : ""}${costInflationPct.toFixed(1)}%.`;

  const narrativeId = `${upgradeMsg} ${bottleneckMsg}`;

  return {
    leontiefMultiplier,
    dvaSharePct,
    fvaSharePct,
    baselineDvaSharePct,
    dvaIndex,
    costInflationPct,
    bottleneckRiskScore,
    resilienceStatus,
    netFiscalBalanceIdx,
    netTradeBalanceIdx,
    smileStages,
    timeline,
    narrativeId,
  };
}

/** 2D Sweep 1: Raw Export Restriction × Supplier Substitution Elasticity */
export function buildRestrictionElasticitySweep(
  params: SupplyChainParams
): RestrictionElasticityCell[] {
  const restrictions = [0, 20, 40, 60, 80, 100];
  const elasticities = [0.35, 0.7, 1.1, 1.5, 1.9, 2.3];
  const cells: RestrictionElasticityCell[] = [];

  for (const rawExportRestrictionPct of restrictions) {
    for (const substitutionElasticity of elasticities) {
      const res = runSupplyChainSimulation({
        ...params,
        rawExportRestrictionPct,
        substitutionElasticity,
      });
      cells.push({
        rawExportRestrictionPct,
        substitutionElasticity,
        dvaSharePct: res.dvaSharePct,
        costInflationPct: res.costInflationPct,
        bottleneckRiskScore: res.bottleneckRiskScore,
      });
    }
  }
  return cells;
}

/** 2D Sweep 2: Local Content (TKDN) × Foreign Tech Dependency */
export function buildTkdnTechSweep(params: SupplyChainParams): TkdnTechCell[] {
  const tkdns = [20, 35, 50, 65, 80, 90];
  const techs = [15, 30, 45, 60, 75, 85];
  const cells: TkdnTechCell[] = [];

  for (const localContentTargetPct of tkdns) {
    for (const foreignTechDependencyPct of techs) {
      const res = runSupplyChainSimulation({
        ...params,
        localContentTargetPct,
        foreignTechDependencyPct,
      });
      cells.push({
        localContentTargetPct,
        foreignTechDependencyPct,
        costInflationPct: res.costInflationPct,
        netTradeBalanceIdx: res.netTradeBalanceIdx,
        dvaSharePct: res.dvaSharePct,
      });
    }
  }
  return cells;
}

/** 1D Sweep 3: Destination Market Tariff / CBAM Escalation (0%–45%) */
export function buildTariffSweep(params: SupplyChainParams): TariffSweepPoint[] {
  const tariffs = [0, 5, 10, 15, 20, 25, 30, 35, 45];
  return tariffs.map((destinationTariffPct) => {
    const res = runSupplyChainSimulation({
      ...params,
      destinationTariffPct,
    });
    return {
      destinationTariffPct,
      netTradeBalanceIdx: res.netTradeBalanceIdx,
      dvaIndex: res.dvaIndex,
      bottleneckRiskScore: res.bottleneckRiskScore,
      costInflationPct: res.costInflationPct,
    };
  });
}

// LocalStorage Persistence Helpers (max 6 scenarios)
function isValidScenario(item: unknown): item is SavedSupplyChainScenario {
  if (!item || typeof item !== "object") return false;
  const x = item as Record<string, unknown>;
  return (
    typeof x.id === "string" &&
    typeof x.name === "string" &&
    typeof x.caseId === "string" &&
    x.params !== null &&
    typeof x.params === "object" &&
    typeof x.dvaSharePct === "number" &&
    typeof x.leontiefMultiplier === "number"
  );
}

export function loadSavedSupplyChainScenarios(): SavedSupplyChainScenario[] {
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

export function saveSupplyChainScenario(
  name: string,
  cs: SupplyChainCaseStudy,
  params: SupplyChainParams,
  result: SupplyChainResult
): SavedSupplyChainScenario[] {
  const existing = loadSavedSupplyChainScenarios();
  const entry: SavedSupplyChainScenario = {
    id: `gvc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: name.trim(),
    createdAt: new Date().toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }),
    caseId: cs.id,
    ecosystemLabel: cs.shortLabel,
    params: { ...params },
    dvaSharePct: result.dvaSharePct,
    leontiefMultiplier: result.leontiefMultiplier,
    costInflationPct: result.costInflationPct,
    bottleneckRiskScore: result.bottleneckRiskScore,
    resilienceStatus: result.resilienceStatus,
  };
  const next = [entry, ...existing].slice(0, MAX_SAVED_SCENARIOS);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore quota errors
    }
  }
  return next;
}

export function deleteSupplyChainScenario(id: string): SavedSupplyChainScenario[] {
  const next = loadSavedSupplyChainScenarios().filter((s) => s.id !== id);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }
  return next;
}

export function clearSupplyChainScenarios(): SavedSupplyChainScenario[] {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  }
  return [];
}
