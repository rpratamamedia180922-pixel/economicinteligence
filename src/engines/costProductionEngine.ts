export interface CostProductionParams {
  marketPriceKIdr: number; // 20 - 240 rb Rp/unit harga jual pasar (P)
  fixedCostMIdr: number; // 2 - 80 jt Rp/bln biaya tetap (sewa, mesin, depresiasi)
  wagePerLaborIdx: number; // 15 - 95 poin indeks upah tenaga kerja variabel
  materialCostKIdr: number; // 8 - 110 rb Rp/unit biaya bahan baku & energi langsung
  capacityScaleIdx: number; // 25 - 95 poin kapasitas pabrik/toko & skala ekonomi
  techEfficiencyIdx: number; // 20 - 95 poin produktivitas faktor total (TFP) & otomasi
  diminishingReturnsIdx: number; // 15 - 95 poin intensitas hasil marjinal menurun (kepadatan)
  selectedOutputQ: number; // 50 - 1000 unit target volume produksi pilihan pengguna
  unitTaxKIdr: number; // 0 - 45 rb Rp/unit pajak spesifik / cukai per unit
  marketPowerIdx: number; // 0 - 70 poin kekuatan harga (0 = persaingan sempurna)
}

export type ProductionDecisionStatus =
  | "Laba Ekonomi Positif (P > ATC)"
  | "Titik Impas / Laba Normal (P ≈ ATC)"
  | "Rugi, Tetap Operasi (AVC ≤ P < ATC)"
  | "Tutup Usaha Sementara (P < AVC)";

export interface CostCurvePoint {
  q: number; // output units
  priceKIdr: number;
  mrKIdr: number;
  fcMIdr: number;
  vcMIdr: number;
  tcMIdr: number;
  trMIdr: number;
  profitMIdr: number;
  afcKIdr: number | null;
  avcKIdr: number;
  atcKIdr: number | null;
  mcKIdr: number;
}

export interface ProductionCurvePoint {
  labor: number; // workers (0 - 16)
  tp: number; // total product (units)
  ap: number; // average product (units/worker)
  mp: number; // marginal product (units/extra worker)
  stageLabel: "Tahap I (Naik)" | "Tahap II (Menurun)" | "Tahap III (Negatif)";
}

export interface OutputZoneSummary {
  zoneId: "small" | "bep_zone" | "optimal_zone" | "overcapacity";
  label: string;
  rangeLabel: string;
  avgTotalCostKIdr: number;
  marginalCostKIdr: number;
  profitMIdr: number;
  economicNote: string;
}

export interface CostProductionResult {
  optimalOutputQ: number;
  mcEqualsPriceQ: number;
  economicProfitMIdr: number;
  selectedProfitMIdr: number;
  breakEvenUnits: number | null;
  breakEvenPriceKIdr: number;
  minAtcOutputQ: number;
  shutdownPriceKIdr: number;
  shutdownOutputQ: number;
  avgTotalCostAtOptKIdr: number;
  avgVarCostAtOptKIdr: number;
  marginalCostAtOptKIdr: number;
  degreeOfOperatingLeverage: number;
  decisionStatus: ProductionDecisionStatus;
  costCurves: CostCurvePoint[];
  productionCurves: ProductionCurvePoint[];
  zones: OutputZoneSummary[];
  policySummary: string;
}

export interface CostCaseStudy {
  id: string;
  shortLabel: string;
  episode: string;
  categoryTag: string;
  period: string;
  contextSummary: string;
  structuralLesson: string;
  defaultParams: CostProductionParams;
}

export interface CostPreset {
  id: string;
  label: string;
  description: string;
  params: CostProductionParams;
}

export interface SavedCostScenario {
  id: string;
  name: string;
  caseId: string;
  caseLabel: string;
  params: CostProductionParams;
  optimalOutputQ: number;
  economicProfitMIdr: number;
  breakEvenPriceKIdr: number;
  shutdownPriceKIdr: number;
  decisionStatus: ProductionDecisionStatus;
  createdAt: string;
}

export interface PriceDecisionSweepPoint {
  marketPriceKIdr: number;
  economicProfitMIdr: number;
  optimalOutputQ: number;
  operatingModeCode: 0 | 1 | 2; // 0=shutdown, 1=loss_continue, 2=profit
}

export interface FixedCostLeverageSweepPoint {
  fixedCostMIdr: number;
  breakEvenPriceKIdr: number;
  degreeOfOperatingLeverage: number;
  economicProfitMIdr: number;
}

export interface DiminishingReturnsSweepPoint {
  diminishingReturnsIdx: number;
  minAtcKIdr: number;
  optimalOutputQ: number;
  marginalCostAt600KIdr: number;
}

const STORAGE_COST_KEY = "ei_cost_production_scenarios_v1";

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export const DEFAULT_COST_PARAMS: CostProductionParams = {
  marketPriceKIdr: 125,
  fixedCostMIdr: 18,
  wagePerLaborIdx: 48,
  materialCostKIdr: 42,
  capacityScaleIdx: 56,
  techEfficiencyIdx: 58,
  diminishingReturnsIdx: 52,
  selectedOutputQ: 500,
  unitTaxKIdr: 5,
  marketPowerIdx: 0,
};

export const COST_PRESETS: CostPreset[] = [
  {
    id: "economic_profit",
    label: "Laba Ekonomi Positif (P > ATC)",
    description:
      "Harga pasar (Rp 145 rb) berada nyaman di atas minimum ATC sehingga perusahaan meraup laba ekonomi positif pada output P = MC.",
    params: {
      marketPriceKIdr: 145,
      fixedCostMIdr: 16,
      wagePerLaborIdx: 44,
      materialCostKIdr: 38,
      capacityScaleIdx: 60,
      techEfficiencyIdx: 64,
      diminishingReturnsIdx: 48,
      selectedOutputQ: 600,
      unitTaxKIdr: 4,
      marketPowerIdx: 0,
    },
  },
  {
    id: "loss_continue_operate",
    label: "Rugi, Tetap Jalan (AVC ≤ P < ATC)",
    description:
      "Harga turun ke Rp 82 rb—di bawah ATC tetapi masih di atas AVC minimum. Tetap beroperasi meminimalkan rugi karena menutup sebagian biaya tetap.",
    params: {
      marketPriceKIdr: 82,
      fixedCostMIdr: 28,
      wagePerLaborIdx: 48,
      materialCostKIdr: 42,
      capacityScaleIdx: 56,
      techEfficiencyIdx: 56,
      diminishingReturnsIdx: 52,
      selectedOutputQ: 450,
      unitTaxKIdr: 4,
      marketPowerIdx: 0,
    },
  },
  {
    id: "shutdown_point",
    label: "Tutup Usaha Sementara (P < AVC)",
    description:
      "Lonjakan biaya bahan baku & pajak membuat AVC minimum melampaui harga jual Rp 38 rb. Produksi dihentikan (Q* = 0) agar rugi sebatas biaya tetap.",
    params: {
      marketPriceKIdr: 38,
      fixedCostMIdr: 22,
      wagePerLaborIdx: 68,
      materialCostKIdr: 64,
      capacityScaleIdx: 52,
      techEfficiencyIdx: 42,
      diminishingReturnsIdx: 62,
      selectedOutputQ: 300,
      unitTaxKIdr: 12,
      marketPowerIdx: 0,
    },
  },
  {
    id: "high_fc_digital_scale",
    label: "Skala Digital & Biaya Tetap Tinggi",
    description:
      "Biaya tetap server & riset sangat tinggi (Rp 46 jt), namun biaya marjinal unit rendah mendorong skala ekonomi besar dan operating leverage tinggi.",
    params: {
      marketPriceKIdr: 115,
      fixedCostMIdr: 46,
      wagePerLaborIdx: 28,
      materialCostKIdr: 14,
      capacityScaleIdx: 88,
      techEfficiencyIdx: 86,
      diminishingReturnsIdx: 22,
      selectedOutputQ: 750,
      unitTaxKIdr: 0,
      marketPowerIdx: 28,
    },
  },
];

export const COST_CASE_STUDIES: CostCaseStudy[] = [
  {
    id: "idn_coffee_fnb",
    shortLabel: "RI Kedai Kopi & F&B",
    episode: "Indonesia — UMKM Kedai Kopi, Sewa Ruko & Titik Impas Harian",
    categoryTag: "Pasar Indonesia",
    period: "2020–2025",
    contextSummary:
      "Pelaku kedai kopi dan F&B perkotaan menghadapi biaya tetap sewa ruko dan mesin espresso yang cukup kaku, sementara kapasitas barista terbatas memicu hasil marjinal menurun saat jam puncak.",
    structuralLesson:
      "Menjaga margin kontribusi (P − AVC) tetap positif selama sewa berjalan menentukan daya tahan UMKM saat permintaan melemah.",
    defaultParams: { ...DEFAULT_COST_PARAMS },
  },
  {
    id: "idn_garment_labor",
    shortLabel: "RI Tekstil & Garmen",
    episode: "Indonesia — Pabrik Tekstil & Garmen Padat Karya",
    categoryTag: "Pasar Indonesia",
    period: "2019–2025",
    contextSummary:
      "Industri tekstil dan garmen sensitif terhadap perubahan upah minimum, harga bahan baku impor, serta utilisasi mesin ketika pesanan ekspor berfluktuasi.",
    structuralLesson:
      "Pada industri berbiaya variabel tinggi, sedikit kenaikan upah atau bahan baku langsung menggeser ke atas kurva AVC dan batas harga tutup usaha.",
    defaultParams: {
      marketPriceKIdr: 108,
      fixedCostMIdr: 16,
      wagePerLaborIdx: 72,
      materialCostKIdr: 56,
      capacityScaleIdx: 58,
      techEfficiencyIdx: 50,
      diminishingReturnsIdx: 56,
      selectedOutputQ: 500,
      unitTaxKIdr: 3,
      marketPowerIdx: 8,
    },
  },
  {
    id: "idn_saas_digital",
    shortLabel: "RI SaaS & Digital",
    episode: "Indonesia — Startup SaaS & Produk Digital Skala Ekonomi Tinggi",
    categoryTag: "Pasar Indonesia",
    period: "2020–2025",
    contextSummary:
      "Perusahaan perangkat lunak menanggung biaya tetap besar untuk tim rekayasa dan server, tetapi biaya tambahan melayani pengguna baru sangat rendah.",
    structuralLesson:
      "Operating leverage tinggi membuat kerugian awal besar sebelum BEP, namun laba melonjak tajam begitu volume melewati titik impas.",
    defaultParams: {
      marketPriceKIdr: 118,
      fixedCostMIdr: 48,
      wagePerLaborIdx: 26,
      materialCostKIdr: 12,
      capacityScaleIdx: 90,
      techEfficiencyIdx: 88,
      diminishingReturnsIdx: 20,
      selectedOutputQ: 800,
      unitTaxKIdr: 0,
      marketPowerIdx: 32,
    },
  },
  {
    id: "cls_perfect_comp_agri",
    shortLabel: "Klasik Pertanian",
    episode: "Teori Klasik — Pertanian Persaingan Sempurna (Price Taker)",
    categoryTag: "Ilustrasi Teori Klasik",
    period: "Model Dasar",
    contextSummary:
      "Petani individu menerima harga pasar yang ditentukan penawaran-permintaan agregat sehingga MR selalu sama dengan P dan keputusan output mengikuti P = MC.",
    structuralLesson:
      "Dalam jangka panjang persaingan sempurna, masuk-keluarnya produsen baru mendorong harga menuju titik minimum ATC (laba ekonomi nol).",
    defaultParams: {
      marketPriceKIdr: 86,
      fixedCostMIdr: 12,
      wagePerLaborIdx: 42,
      materialCostKIdr: 34,
      capacityScaleIdx: 50,
      techEfficiencyIdx: 56,
      diminishingReturnsIdx: 60,
      selectedOutputQ: 450,
      unitTaxKIdr: 0,
      marketPowerIdx: 0,
    },
  },
  {
    id: "cls_natural_monopoly",
    shortLabel: "Klasik Monopoli Alamiah",
    episode: "Teori Klasik — Utilitas & Monopoli Alamiah (ATC Terus Menurun)",
    categoryTag: "Ilustrasi Teori Klasik",
    period: "Model Dasar",
    contextSummary:
      "Perusahaan utilitas jaringan (air, listrik, rel) memiliki biaya tetap raksasa dan biaya marjinal datar sehingga satu operator besar lebih efisien daripada banyak pemain kecil.",
    structuralLesson:
      "Jika dipaksa menetapkan harga P = MC, monopoli alamiah akan rugi karena MC selalu berada di bawah ATC.",
    defaultParams: {
      marketPriceKIdr: 132,
      fixedCostMIdr: 62,
      wagePerLaborIdx: 30,
      materialCostKIdr: 18,
      capacityScaleIdx: 92,
      techEfficiencyIdx: 80,
      diminishingReturnsIdx: 18,
      selectedOutputQ: 850,
      unitTaxKIdr: 2,
      marketPowerIdx: 40,
    },
  },
  {
    id: "cls_diseconomies_scale",
    shortLabel: "Klasik Overcapacity",
    episode: "Teori Klasik — Pabrik Penuh & Diseconomies of Scale",
    categoryTag: "Ilustrasi Teori Klasik",
    period: "Model Dasar",
    contextSummary:
      "Ketika pabrik dipaksa berproduksi melampaui kapasitas desain tanpa menambah mesin, biaya lembur, antrean, dan kerusakan melonjak sehingga MC menanjak curam.",
    structuralLesson:
      "Hukum hasil marjinal menurun membatasi output optimal bahkan ketika harga pasar sedang sangat tinggi.",
    defaultParams: {
      marketPriceKIdr: 175,
      fixedCostMIdr: 24,
      wagePerLaborIdx: 62,
      materialCostKIdr: 50,
      capacityScaleIdx: 34,
      techEfficiencyIdx: 46,
      diminishingReturnsIdx: 88,
      selectedOutputQ: 550,
      unitTaxKIdr: 8,
      marketPowerIdx: 5,
    },
  },
];

function buildCostCoefficients(p: CostProductionParams) {
  // Effective base linear variable cost a (rb Rp / unit)
  const techFactor = 1.24 - (p.techEfficiencyIdx / 100) * 0.42;
  const a = clamp(
    (p.materialCostKIdr * 0.92 + p.wagePerLaborIdx * 0.62) * techFactor +
      p.unitTaxKIdr,
    14,
    220
  );

  // Convexity c (diminishing returns curvature) in rb Rp / (100-unit)^2
  const c = clamp(
    0.45 +
      (p.diminishingReturnsIdx / 100) * 2.45 *
        (1.32 - (p.capacityScaleIdx / 100) * 0.65),
    0.25,
    4.6
  );

  // Specialization dip b ensures b^2 = 4*k*a*c with k in [0.18, 0.42] so MC_min > 0 strictly
  const kDip = clamp(
    0.2 + (p.capacityScaleIdx / 100) * 0.14 + (p.techEfficiencyIdx / 100) * 0.08,
    0.18,
    0.42
  );
  const b = Math.sqrt(Math.max(0.01, kDip * a * c));

  // Price slope for optional market power: P(q) = P0 - theta * q (q = Q / 100)
  const theta = (p.marketPowerIdx / 100) * 6.5;

  return { a, b, c, theta };
}

function evalAvc(q: number, a: number, b: number, c: number): number {
  return Math.max(2, a - b * q + c * q * q);
}

function evalMc(q: number, a: number, b: number, c: number): number {
  return Math.max(2, a - 2 * b * q + 3 * c * q * q);
}

export function runCostProductionSimulation(
  rawParams: CostProductionParams
): CostProductionResult {
  const p: CostProductionParams = {
    marketPriceKIdr: clamp(rawParams.marketPriceKIdr, 20, 240),
    fixedCostMIdr: clamp(rawParams.fixedCostMIdr, 2, 80),
    wagePerLaborIdx: clamp(rawParams.wagePerLaborIdx, 15, 95),
    materialCostKIdr: clamp(rawParams.materialCostKIdr, 8, 110),
    capacityScaleIdx: clamp(rawParams.capacityScaleIdx, 25, 95),
    techEfficiencyIdx: clamp(rawParams.techEfficiencyIdx, 20, 95),
    diminishingReturnsIdx: clamp(rawParams.diminishingReturnsIdx, 15, 95),
    selectedOutputQ: clamp(rawParams.selectedOutputQ, 50, 1000),
    unitTaxKIdr: clamp(rawParams.unitTaxKIdr, 0, 45),
    marketPowerIdx: clamp(rawParams.marketPowerIdx, 0, 70),
  };

  const { a, b, c, theta } = buildCostCoefficients(p);

  // Exact analytical Shutdown Point (minimum of AVC where MC = AVC)
  const qShutdown = clamp(b / (2 * c), 0.1, 10.0);
  const shutdownOutputQ = Math.round(qShutdown * 100);
  const shutdownPriceKIdr = round1(evalAvc(qShutdown, a, b, c));

  // Fine grid search for exact minimum ATC (break-even price) & profit-maximizing Q*
  let minAtc = Number.POSITIVE_INFINITY;
  let qMinAtc = 1.0;

  let bestProfit = -p.fixedCostMIdr;
  let qOpt = 0;

  let bestMrMcDiff = Number.POSITIVE_INFINITY;
  let qMrMc = 0;

  let breakEvenUnits: number | null = null;

  for (let Q = 10; Q <= 1200; Q += 5) {
    const q = Q / 100;
    const priceAtQ = Math.max(5, p.marketPriceKIdr - theta * q);
    const mrAtQ = Math.max(0, p.marketPriceKIdr - 2 * theta * q);
    const avc = evalAvc(q, a, b, c);
    const mc = evalMc(q, a, b, c);
    const afc = (p.fixedCostMIdr * 1000) / Q;
    const atc = afc + avc;
    const vcM = (Q * avc) / 1000;
    const tcM = p.fixedCostMIdr + vcM;
    const trM = (Q * priceAtQ) / 1000;
    const profitM = trM - tcM;

    if (atc < minAtc) {
      minAtc = atc;
      qMinAtc = q;
    }

    if (breakEvenUnits === null && profitM >= 0 && Q <= 1000) {
      breakEvenUnits = Q;
    }

    // Track rising-MC intersection where MR ≈ MC (within visible range 0..1000)
    if (Q <= 1000 && q >= qShutdown * 0.85) {
      const diff = Math.abs(mrAtQ - mc);
      if (diff < bestMrMcDiff) {
        bestMrMcDiff = diff;
        qMrMc = q;
      }
    }

    if (Q <= 1000 && profitM > bestProfit) {
      bestProfit = profitM;
      qOpt = q;
    }
  }

  const breakEvenPriceKIdr = round1(minAtc);
  const minAtcOutputQ = Math.round(qMinAtc * 100);
  const mcEqualsPriceQ = Math.round(qMrMc * 100);

  // If best operating profit is worse than shutting down (-FC), optimal Q* = 0
  const shouldShutdown =
    p.marketPriceKIdr < shutdownPriceKIdr - 0.1 || bestProfit < -p.fixedCostMIdr;
  const optimalOutputQ = shouldShutdown ? 0 : Math.round(qOpt * 100);
  const economicProfitMIdr = shouldShutdown
    ? round2(-p.fixedCostMIdr)
    : round2(bestProfit);

  const qOptSafe = optimalOutputQ > 0 ? optimalOutputQ / 100 : qMinAtc;
  const avgVarCostAtOptKIdr = round1(evalAvc(qOptSafe, a, b, c));
  const avgTotalCostAtOptKIdr = round1(
    (p.fixedCostMIdr * 1000) / Math.max(10, qOptSafe * 100) + avgVarCostAtOptKIdr
  );
  const marginalCostAtOptKIdr = round1(evalMc(qOptSafe, a, b, c));

  // Selected Output Profit (from user's slider)
  const qSel = p.selectedOutputQ / 100;
  const pSel = Math.max(5, p.marketPriceKIdr - theta * qSel);
  const vcSel = (p.selectedOutputQ * evalAvc(qSel, a, b, c)) / 1000;
  const trSel = (p.selectedOutputQ * pSel) / 1000;
  const selectedProfitMIdr = round2(trSel - (p.fixedCostMIdr + vcSel));

  // Degree of Operating Leverage (DOL) = Contribution Margin / (Contribution Margin - FC)
  const cmAtOpt = Math.max(
    0.1,
    (Math.max(10, optimalOutputQ || p.selectedOutputQ) *
      (Math.max(5, p.marketPriceKIdr - theta * qOptSafe) - avgVarCostAtOptKIdr)) /
      1000
  );
  const denomDol = Math.max(1.2, Math.abs(cmAtOpt - p.fixedCostMIdr));
  const degreeOfOperatingLeverage = round2(
    clamp(cmAtOpt / denomDol, 1.0, 9.5)
  );

  // Cost Curves for plotting (Q = 0..1000 step 50)
  const costCurves: CostCurvePoint[] = [];
  for (let Q = 0; Q <= 1000; Q += 50) {
    const q = Q / 100;
    const priceKIdr = round1(Math.max(5, p.marketPriceKIdr - theta * q));
    const mrKIdr = round1(Math.max(0, p.marketPriceKIdr - 2 * theta * q));
    const avc = evalAvc(q, a, b, c);
    const mc = evalMc(q, a, b, c);
    const vcM = (Q * avc) / 1000;
    const tcM = p.fixedCostMIdr + vcM;
    const trM = (Q * priceKIdr) / 1000;
    const afc = Q === 0 ? null : round1((p.fixedCostMIdr * 1000) / Q);
    const atc = Q === 0 ? null : round1(afc! + avc);
    costCurves.push({
      q: Q,
      priceKIdr,
      mrKIdr,
      fcMIdr: round2(p.fixedCostMIdr),
      vcMIdr: round2(vcM),
      tcMIdr: round2(tcM),
      trMIdr: round2(trM),
      profitMIdr: round2(trM - tcM),
      afcKIdr: afc,
      avcKIdr: round1(avc),
      atcKIdr: atc,
      mcKIdr: round1(mc),
    });
  }

  // Short-Run Production Curves (TP, AP, MP vs Labor 0..16)
  const prodScale = 0.72 + (p.techEfficiencyIdx / 100) * 0.65;
  const prodCap = 14 + (p.capacityScaleIdx / 100) * 14;
  const crowdRate = 0.65 + (p.diminishingReturnsIdx / 100) * 0.9;
  const productionCurves: ProductionCurvePoint[] = [];
  let prevTp = 0;
  for (let L = 0; L <= 16; L++) {
    const tpRaw =
      L === 0 ? 0 : prodScale * (prodCap * 0.85 * L * L - crowdRate * L * L * L);
    const tp = Math.max(0, round1(tpRaw));
    const ap = L === 0 ? 0 : round1(tp / L);
    const mp = L === 0 ? 0 : round1(tp - prevTp);
    prevTp = tp;
    const stageLabel: ProductionCurvePoint["stageLabel"] =
      mp < 0
        ? "Tahap III (Negatif)"
        : L <= 4 || mp >= ap
        ? "Tahap I (Naik)"
        : "Tahap II (Menurun)";
    productionCurves.push({
      labor: L,
      tp,
      ap,
      mp,
      stageLabel,
    });
  }

  // 4 Output Zones Summary Table
  const zoneSpecs: Array<{
    zoneId: OutputZoneSummary["zoneId"];
    label: string;
    sampleQ: number;
    rangeLabel: string;
    economicNote: string;
  }> = [
    {
      zoneId: "small",
      label: "Skala Rendah (Beban FC Berat)",
      sampleQ: 150,
      rangeLabel: "50–250 unit",
      economicNote:
        "AFC masih sangat tinggi karena biaya tetap dibagi sedikit output.",
    },
    {
      zoneId: "bep_zone",
      label: "Area Titik Impas (ATC Min)",
      sampleQ: Math.max(100, Math.min(900, minAtcOutputQ)),
      rangeLabel: `~${minAtcOutputQ} unit`,
      economicNote:
        "Efisiensi biaya per unit tertinggi; menjadi acuan harga jangka panjang.",
    },
    {
      zoneId: "optimal_zone",
      label: "Area Output Optimal (P = MC)",
      sampleQ: Math.max(100, Math.min(950, mcEqualsPriceQ || 500)),
      rangeLabel: `${optimalOutputQ} unit`,
      economicNote:
        "Laba ekonomi dimaksimalkan atau kerugian jangka pendek diminimalkan.",
    },
    {
      zoneId: "overcapacity",
      label: "Overcapacity (MC Menanjak)",
      sampleQ: 950,
      rangeLabel: "850–1.000 unit",
      economicNote:
        "Hukum hasil marjinal menurun menekan margin tiap tambahan unit akhir.",
    },
  ];

  const zones: OutputZoneSummary[] = zoneSpecs.map((z) => {
    const qz = z.sampleQ / 100;
    const avcz = evalAvc(qz, a, b, c);
    const atcz = (p.fixedCostMIdr * 1000) / z.sampleQ + avcz;
    const mcz = evalMc(qz, a, b, c);
    const pz = Math.max(5, p.marketPriceKIdr - theta * qz);
    const profitZ = (z.sampleQ * (pz - atcz)) / 1000;
    return {
      zoneId: z.zoneId,
      label: z.label,
      rangeLabel: z.rangeLabel,
      avgTotalCostKIdr: round1(atcz),
      marginalCostKIdr: round1(mcz),
      profitMIdr: round2(profitZ),
      economicNote: z.economicNote,
    };
  });

  // Decision Status Classification
  let decisionStatus: ProductionDecisionStatus;
  if (shouldShutdown) {
    decisionStatus = "Tutup Usaha Sementara (P < AVC)";
  } else if (
    Math.abs(economicProfitMIdr) <= 0.35 ||
    Math.abs(p.marketPriceKIdr - breakEvenPriceKIdr) <= 1.8
  ) {
    decisionStatus = "Titik Impas / Laba Normal (P ≈ ATC)";
  } else if (economicProfitMIdr > 0) {
    decisionStatus = "Laba Ekonomi Positif (P > ATC)";
  } else {
    decisionStatus = "Rugi, Tetap Operasi (AVC ≤ P < ATC)";
  }

  let policySummary: string;
  if (decisionStatus === "Laba Ekonomi Positif (P > ATC)") {
    policySummary =
      "Harga jual berada di atas biaya total rata-rata (ATC), menghasilkan laba ekonomi positif pada output optimal P = MC. Dalam pasar persaingan, laba ini menarik pesaing baru dalam jangka panjang.";
  } else if (decisionStatus === "Titik Impas / Laba Normal (P ≈ ATC)") {
    policySummary =
      "Perusahaan berada di titik impas: seluruh biaya eksplisit dan biaya peluang modal tertutup pas (laba normal), mencerminkan keseimbangan jangka panjang persaingan sempurna.";
  } else if (decisionStatus === "Rugi, Tetap Operasi (AVC ≤ P < ATC)") {
    policySummary =
      "Walaupun merugi secara total karena P < ATC, harga masih di atas AVC minimum sehingga setiap unit menyumbang margin untuk menutup sebagian biaya tetap yang sudah terlanjur keluar.";
  } else {
    policySummary =
      "Harga pasar berada di bawah biaya variabel rata-rata minimum (AVC). Melanjutkan produksi justru memperbesar rugi melebihi biaya tetap, sehingga keputusan rasional jangka pendek adalah berhenti sementara (Q* = 0).";
  }

  return {
    optimalOutputQ,
    mcEqualsPriceQ,
    economicProfitMIdr,
    selectedProfitMIdr,
    breakEvenUnits,
    breakEvenPriceKIdr,
    minAtcOutputQ,
    shutdownPriceKIdr,
    shutdownOutputQ,
    avgTotalCostAtOptKIdr,
    avgVarCostAtOptKIdr,
    marginalCostAtOptKIdr,
    degreeOfOperatingLeverage,
    decisionStatus,
    costCurves,
    productionCurves,
    zones,
    policySummary,
  };
}

export function buildPriceDecisionSweep(
  baseParams: CostProductionParams
): PriceDecisionSweepPoint[] {
  const prices = [20, 40, 60, 80, 100, 120, 140, 160, 180, 200, 220];
  return prices.map((price) => {
    const sim = runCostProductionSimulation({
      ...baseParams,
      marketPriceKIdr: price,
    });
    const code: 0 | 1 | 2 =
      sim.decisionStatus === "Tutup Usaha Sementara (P < AVC)"
        ? 0
        : sim.decisionStatus === "Rugi, Tetap Operasi (AVC ≤ P < ATC)"
        ? 1
        : 2;
    return {
      marketPriceKIdr: price,
      economicProfitMIdr: sim.economicProfitMIdr,
      optimalOutputQ: sim.optimalOutputQ,
      operatingModeCode: code,
    };
  });
}

export function buildFixedCostLeverageSweep(
  baseParams: CostProductionParams
): FixedCostLeverageSweepPoint[] {
  const fcs = [5, 15, 25, 35, 45, 55, 65, 80];
  return fcs.map((fc) => {
    const sim = runCostProductionSimulation({
      ...baseParams,
      fixedCostMIdr: fc,
    });
    return {
      fixedCostMIdr: fc,
      breakEvenPriceKIdr: sim.breakEvenPriceKIdr,
      degreeOfOperatingLeverage: sim.degreeOfOperatingLeverage,
      economicProfitMIdr: sim.economicProfitMIdr,
    };
  });
}

export function buildDiminishingReturnsSweep(
  baseParams: CostProductionParams
): DiminishingReturnsSweepPoint[] {
  const drs = [15, 28, 42, 55, 68, 82, 95];
  return drs.map((dr) => {
    const sim = runCostProductionSimulation({
      ...baseParams,
      diminishingReturnsIdx: dr,
    });
    const pt600 =
      sim.costCurves.find((c) => c.q === 600) ??
      sim.costCurves[sim.costCurves.length - 1];
    return {
      diminishingReturnsIdx: dr,
      minAtcKIdr: sim.breakEvenPriceKIdr,
      optimalOutputQ: sim.optimalOutputQ,
      marginalCostAt600KIdr: pt600.mcKIdr,
    };
  });
}

export function loadSavedCostScenarios(): SavedCostScenario[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_COST_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCostScenario(
  name: string,
  activeCase: CostCaseStudy,
  params: CostProductionParams,
  result: CostProductionResult
): SavedCostScenario[] {
  const existing = loadSavedCostScenarios();
  const nextItem: SavedCostScenario = {
    id: `cost_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name,
    caseId: activeCase.id,
    caseLabel: activeCase.shortLabel,
    params: { ...params },
    optimalOutputQ: result.optimalOutputQ,
    economicProfitMIdr: result.economicProfitMIdr,
    breakEvenPriceKIdr: result.breakEvenPriceKIdr,
    shutdownPriceKIdr: result.shutdownPriceKIdr,
    decisionStatus: result.decisionStatus,
    createdAt: new Date().toISOString(),
  };
  const updated = [nextItem, ...existing].slice(0, 6);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_COST_KEY, JSON.stringify(updated));
    } catch {
      // ignore storage quota errors
    }
  }
  return updated;
}

export function deleteCostScenario(id: string): SavedCostScenario[] {
  const next = loadSavedCostScenarios().filter((s) => s.id !== id);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_COST_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }
  return next;
}

export function clearCostScenarios(): SavedCostScenario[] {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(STORAGE_COST_KEY);
    } catch {
      // ignore storage errors
    }
  }
  return [];
}
