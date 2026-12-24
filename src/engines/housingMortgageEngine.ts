export interface HousingMortgageParams {
  mortgageInterestRate: number; // 3.0 - 14.0 % suku bunga dasar KPR pasar
  ltvCapPct: number; // 60 - 95 % batas maksimum Loan-to-Value (rasio kredit terhadap agunan)
  zoningSupplyElasticity: number; // 15 - 95 poin fleksibilitas zonasi, FAR & kecepatan izin lahan
  flppSubsidyAllocation: number; // 0 - 60 % cakupan subsidi bunga/uang muka FLPP & Tapera
  todTransitConnectivity: number; // 10 - 95 poin integrasi hunian dengan angkutan umum massal (TOD)
  publicRentalShare: number; // 5 - 70 % porsi rusunawa & hunian sewa publik terjangkau
  landSpeculationTax: number; // 0 - 10 % tarif pajak lahan menganggur & properti spekulatif
  constructionCostInflation: number; // 1.5 - 12.0 %/thn inflasi semen, baja & upah konstruksi
  urbanHouseholdIncomeGrowth: number; // 1.0 - 9.0 %/thn pertumbuhan pendapatan riil rumah tangga kota
  mortgageTenorYears: number; // 10 - 35 tahun rata-rata jangka waktu KPR
}

export type HousingMarketStatus =
  | "Pasar Terjangkau & Backlog Menyusut"
  | "Keseimbangan Transisi Terkendali"
  | "Inflasi Harga & Ketimpangan Keterjangkauan"
  | "Krisis Backlog & Beban Cicilan KPR";

export interface HousingSegmentBreakdown {
  segmentId: "mbr_flpp" | "middle_commercial" | "urban_public_rental" | "tod_apartment";
  label: string;
  description: string;
  affordabilityIdx: number;
  monthlyBurdenPct: number;
  supplyGrowthPct: number;
  structuralNote: string;
}

export interface HousingTimelinePoint {
  year: number;
  label: string;
  realHousePriceIdx: number;
  rigidZoningPriceIdx: number;
  cumulativeBacklogClearedPct: number;
  housingStockIdx: number;
  rigidZoningStockIdx: number;
}

export interface HousingMortgageResult {
  priceToIncomeRatio: number;
  mortgageBurdenPct: number;
  backlogReductionRatePct: number;
  housingAffordabilityIdx: number;
  newSupplyGrowthPct: number;
  mortgageNplRiskPct: number;
  realHousePriceIdx: number;
  effectiveMortgageRatePct: number;
  totalInterestPctOfLoan: number;
  housingMarketStatus: HousingMarketStatus;
  segments: HousingSegmentBreakdown[];
  timeline: HousingTimelinePoint[];
  policySummary: string;
}

export interface HousingCaseStudy {
  id: string;
  shortLabel: string;
  episode: string;
  categoryTag: string;
  period: string;
  contextSummary: string;
  structuralLesson: string;
  defaultParams: HousingMortgageParams;
}

export interface HousingPreset {
  id: string;
  label: string;
  description: string;
  params: HousingMortgageParams;
}

export interface SavedHousingScenario {
  id: string;
  name: string;
  caseId: string;
  caseLabel: string;
  params: HousingMortgageParams;
  priceToIncomeRatio: number;
  mortgageBurdenPct: number;
  backlogReductionRatePct: number;
  housingAffordabilityIdx: number;
  housingMarketStatus: HousingMarketStatus;
  createdAt: string;
}

export interface MortgageRateSweepPoint {
  mortgageInterestRate: number;
  realHousePriceIdx: number;
  mortgageBurdenPct: number;
  newSupplyGrowthPct: number;
}

export interface ZoningSubsidySweepPoint {
  zoningSupplyElasticity: number;
  priceHighSubsidyIdx: number;
  priceLowSubsidyIdx: number;
  supplyHighSubsidyPct: number;
  supplyLowSubsidyPct: number;
}

export interface TenorLtvSweepPoint {
  mortgageTenorYears: number;
  mortgageBurdenPct: number;
  totalInterestPctOfLoan: number;
  mortgageNplRiskPct: number;
}

const STORAGE_HOUSING_KEY = "ei_housing_mortgage_scenarios_v1";

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export const DEFAULT_HOUSING_PARAMS: HousingMortgageParams = {
  mortgageInterestRate: 8.0,
  ltvCapPct: 85,
  zoningSupplyElasticity: 42,
  flppSubsidyAllocation: 28,
  todTransitConnectivity: 46,
  publicRentalShare: 18,
  landSpeculationTax: 1.5,
  constructionCostInflation: 5.5,
  urbanHouseholdIncomeGrowth: 4.5,
  mortgageTenorYears: 20,
};

export const HOUSING_PRESETS: HousingPreset[] = [
  {
    id: "tod_hdb_supply",
    label: "Reformasi Pasokan TOD & HDB",
    description:
      "Elastisitas zonasi vertikal 84 poin, konektivitas TOD 86 poin, dan rusunawa publik 48% memangkas rasio harga-pendapatan serta mengikis backlog hunian.",
    params: {
      mortgageInterestRate: 5.5,
      ltvCapPct: 85,
      zoningSupplyElasticity: 84,
      flppSubsidyAllocation: 32,
      todTransitConnectivity: 86,
      publicRentalShare: 48,
      landSpeculationTax: 4.5,
      constructionCostInflation: 3.5,
      urbanHouseholdIncomeGrowth: 5.5,
      mortgageTenorYears: 25,
    },
  },
  {
    id: "flpp_rigid_zoning",
    label: "Subsidi FLPP pada Zonasi Kaku",
    description:
      "Subsidi KPR 54% dan LTV 92% di tengah perizinan lahan kaku (20 poin) terkapitalisasi menjadi lonjakan harga tanah daripada menambah stok rumah.",
    params: {
      mortgageInterestRate: 7.5,
      ltvCapPct: 92,
      zoningSupplyElasticity: 20,
      flppSubsidyAllocation: 54,
      todTransitConnectivity: 28,
      publicRentalShare: 10,
      landSpeculationTax: 0.5,
      constructionCostInflation: 6.5,
      urbanHouseholdIncomeGrowth: 3.5,
      mortgageTenorYears: 20,
    },
  },
  {
    id: "rate_hike_freeze",
    label: "Lonjakan Bunga KPR & Konstruksi Beku",
    description:
      "Bunga KPR 12.5% bersama inflasi bahan bangunan 9.5% membekukan konstruksi pengembang dan mengerek cicilan melampaui ambang aman 30%.",
    params: {
      mortgageInterestRate: 12.5,
      ltvCapPct: 75,
      zoningSupplyElasticity: 40,
      flppSubsidyAllocation: 12,
      todTransitConnectivity: 40,
      publicRentalShare: 14,
      landSpeculationTax: 1.0,
      constructionCostInflation: 9.5,
      urbanHouseholdIncomeGrowth: 3.0,
      mortgageTenorYears: 15,
    },
  },
  {
    id: "speculation_backlog",
    label: "Spekulasi Lahan & Beban Cicilan",
    description:
      "Pajak lahan menganggur 0%, pertumbuhan upah lambat (2%), dan rusunawa minim memperlebar krisis backlog perkotaan.",
    params: {
      mortgageInterestRate: 9.5,
      ltvCapPct: 90,
      zoningSupplyElasticity: 22,
      flppSubsidyAllocation: 18,
      todTransitConnectivity: 24,
      publicRentalShare: 8,
      landSpeculationTax: 0.0,
      constructionCostInflation: 7.5,
      urbanHouseholdIncomeGrowth: 2.0,
      mortgageTenorYears: 15,
    },
  },
];

export const HOUSING_CASE_STUDIES: HousingCaseStudy[] = [
  {
    id: "idn_jabodetabek_flpp",
    shortLabel: "RI Jabodetabek & FLPP",
    episode: "Indonesia — KPR FLPP/Tapera & Backlog 9,9 Juta Unit di Jabodetabek",
    categoryTag: "Studi Kasus Indonesia",
    period: "2015–2025",
    contextSummary:
      "Program FLPP memperluas kepemilikan rumah bersubsidi bagi MBR, namun pengembangan tapak di pinggiran terjauh memicu biaya komuter tinggi sementara lahan inti kota mahal dan terbatas.",
    structuralLesson:
      "Subsidi KPR perlu dipadukan dengan pelonggaran KLB/zonasi vertikal dekat simpul kereta serta pajak lahan menganggur agar tidak memicu urban sprawl.",
    defaultParams: { ...DEFAULT_HOUSING_PARAMS },
  },
  {
    id: "idn_tod_rusunawa",
    shortLabel: "RI Koridor TOD & Rusunawa",
    episode: "Indonesia — Hunian Transit (MRT/LRT Jabodebek) & Rusunawa Perkotaan",
    categoryTag: "Studi Kasus Indonesia",
    period: "2020–2025",
    contextSummary:
      "Integrasi rusunami/rusunawa di koridor stasiun MRT, LRT, dan KRL memangkas ongkos transportasi harian pekerja muda serta meningkatkan kepadatan hunian terkelola.",
    structuralLesson:
      "Mengubah koefisien lantai bangunan (KLB) khusus di radius 800m stasiun transit membuka pasokan vertikal terjangkau tanpa memperluas jejak lahan.",
    defaultParams: {
      mortgageInterestRate: 7.0,
      ltvCapPct: 85,
      zoningSupplyElasticity: 66,
      flppSubsidyAllocation: 34,
      todTransitConnectivity: 82,
      publicRentalShare: 36,
      landSpeculationTax: 3.0,
      constructionCostInflation: 4.8,
      urbanHouseholdIncomeGrowth: 5.0,
      mortgageTenorYears: 25,
    },
  },
  {
    id: "sgp_hdb_cpf",
    shortLabel: "Singapura HDB & CPF",
    episode: "Singapura — Hunian Publik HDB & Pembiayaan Tabungan CPF",
    categoryTag: "Benchmark Global",
    period: "1965–2025",
    contextSummary:
      "Mayoritas penduduk tinggal di apartemen HDB milik negara dengan pembiayaan KPR berbunga stabil melalui dana pensiun CPF dan pembatasan spekulasi jual-beli.",
    structuralLesson:
      "Penguasaan bank tanah publik dan pasokan terencana menjaga rasio harga-pendapatan tetap stabil sekitar 4–5x meski kepadatan kota sangat tinggi.",
    defaultParams: {
      mortgageInterestRate: 3.5,
      ltvCapPct: 80,
      zoningSupplyElasticity: 88,
      flppSubsidyAllocation: 42,
      todTransitConnectivity: 94,
      publicRentalShare: 58,
      landSpeculationTax: 7.5,
      constructionCostInflation: 3.2,
      urbanHouseholdIncomeGrowth: 5.0,
      mortgageTenorYears: 25,
    },
  },
  {
    id: "aut_vienna_social",
    shortLabel: "Wina Hunian Sosial",
    episode: "Wina, Austria — Ekosistem Hunian Sewa Sosial & Kooperatif",
    categoryTag: "Benchmark Global",
    period: "1990–2025",
    contextSummary:
      "Lebih dari separuh warga Wina menyewa hunian milik kota atau koperasi nirlaba berbiaya terkendali sehingga pasar sewa swasta ikut terdorong menjaga harga kompetitif.",
    structuralLesson:
      "Pangsa rusunawa atau sewa sosial yang besar memutus keharusan berutang KPR berisiko tinggi bagi rumah tangga berpendapatan menengah-bawah.",
    defaultParams: {
      mortgageInterestRate: 4.5,
      ltvCapPct: 75,
      zoningSupplyElasticity: 78,
      flppSubsidyAllocation: 24,
      todTransitConnectivity: 90,
      publicRentalShare: 66,
      landSpeculationTax: 5.5,
      constructionCostInflation: 3.6,
      urbanHouseholdIncomeGrowth: 4.0,
      mortgageTenorYears: 25,
    },
  },
  {
    id: "jpn_tokyo_zoning",
    shortLabel: "Tokyo Deregulasi Zonasi",
    episode: "Jepang (Tokyo) — Standar Zonasi Nasional & Pasokan Hunian Tinggi",
    categoryTag: "Benchmark Global",
    period: "2002–2025",
    contextSummary:
      "Wewenang zonasi yang sederhana dan terpusat di tingkat nasional mencegah veto NIMBY lokal sehingga pembangunan apartemen baru di sekitar stasiun terus mengimbangi migrasi masuk.",
    structuralLesson:
      "Elastisitas pasokan perumahan yang sangat lentur menahan lonjakan harga riil rumah selama dua dekade meski suku bunga KPR berada di dekat 3%.",
    defaultParams: {
      mortgageInterestRate: 3.2,
      ltvCapPct: 85,
      zoningSupplyElasticity: 92,
      flppSubsidyAllocation: 10,
      todTransitConnectivity: 92,
      publicRentalShare: 22,
      landSpeculationTax: 4.0,
      constructionCostInflation: 2.8,
      urbanHouseholdIncomeGrowth: 3.2,
      mortgageTenorYears: 30,
    },
  },
  {
    id: "usa_exclusionary_zoning",
    shortLabel: "AS/Kanada Zonasi Kaku",
    episode: "Amerika Serikat & Kanada — Zonasi Rumah Tunggal Eksklusif",
    categoryTag: "Benchmark Global",
    period: "2012–2025",
    contextSummary:
      "Pembatasan ketat lahan khusus rumah tapak tunggal di kota-kota pesisir menghambat pembangunan apartemen menengah di saat bunga rendah dan investor memburu aset properti.",
    structuralLesson:
      "Ketika elastisitas pasokan terkunci rendah, pelonggaran kredit dan stimulus permintaan langsung meledakkan rasio harga terhadap pendapatan di atas 8–10x.",
    defaultParams: {
      mortgageInterestRate: 6.8,
      ltvCapPct: 88,
      zoningSupplyElasticity: 18,
      flppSubsidyAllocation: 14,
      todTransitConnectivity: 30,
      publicRentalShare: 10,
      landSpeculationTax: 1.0,
      constructionCostInflation: 6.8,
      urbanHouseholdIncomeGrowth: 3.5,
      mortgageTenorYears: 30,
    },
  },
];

export function runHousingMortgageSimulation(
  rawParams: HousingMortgageParams
): HousingMortgageResult {
  const p: HousingMortgageParams = {
    mortgageInterestRate: clamp(rawParams.mortgageInterestRate, 3.0, 14.0),
    ltvCapPct: clamp(rawParams.ltvCapPct, 60, 95),
    zoningSupplyElasticity: clamp(rawParams.zoningSupplyElasticity, 15, 95),
    flppSubsidyAllocation: clamp(rawParams.flppSubsidyAllocation, 0, 60),
    todTransitConnectivity: clamp(rawParams.todTransitConnectivity, 10, 95),
    publicRentalShare: clamp(rawParams.publicRentalShare, 5, 70),
    landSpeculationTax: clamp(rawParams.landSpeculationTax, 0, 10),
    constructionCostInflation: clamp(
      rawParams.constructionCostInflation,
      1.5,
      12.0
    ),
    urbanHouseholdIncomeGrowth: clamp(
      rawParams.urbanHouseholdIncomeGrowth,
      1.0,
      9.0
    ),
    mortgageTenorYears: clamp(rawParams.mortgageTenorYears, 10, 35),
  };

  // 1. Effective Mortgage Rate (Market rate reduced by FLPP/Tapera subsidy coverage)
  const effectiveMortgageRatePct = round1(
    clamp(p.mortgageInterestRate - p.flppSubsidyAllocation * 0.052, 2.5, 14.0)
  );

  // 2. DiPasquale-Wheaton Demand Capitalization & Supply Elasticity
  // Low supply elasticity amplifies demand shocks (subsidy + LTV + low rate) into price inflation
  const inelasticityFactor = (105 - p.zoningSupplyElasticity) / 90; // ~0.11 (elastic) to 1.0 (rigid)
  const rateCapitalizationBoost = (9.5 - p.mortgageInterestRate) * 2.9;
  const demandStimulus =
    p.flppSubsidyAllocation * 0.44 +
    (p.ltvCapPct - 75) * 0.62 +
    Math.max(0, rateCapitalizationBoost) -
    p.landSpeculationTax * 3.1 -
    p.publicRentalShare * 0.28;

  const newSupplyGrowthPct = round1(
    clamp(
      1.6 +
        p.zoningSupplyElasticity * 0.052 +
        p.todTransitConnectivity * 0.022 +
        p.publicRentalShare * 0.018 +
        p.landSpeculationTax * 0.22 -
        p.constructionCostInflation * 0.24 -
        Math.max(0, p.mortgageInterestRate - 5.5) * 0.36 +
        p.flppSubsidyAllocation * (0.008 + p.zoningSupplyElasticity * 0.00065),
      0.8,
      12.8
    )
  );

  // Real house price index (100 = balanced baseline): falls when rates rise or zoning opens up; surges when subsidy/LTV meets rigid zoning
  const realHousePriceIdx = round1(
    clamp(
      102 +
        demandStimulus * (0.38 + inelasticityFactor * 0.92) +
        (10.0 - p.mortgageInterestRate) * 2.15 +
        p.constructionCostInflation * 1.45 -
        p.zoningSupplyElasticity * 0.34 -
        p.todTransitConnectivity * 0.14 -
        p.publicRentalShare * 0.22,
      68,
      195
    )
  );

  // Price-to-Income Ratio (PIR): median house price / median annual urban household income
  const priceToIncomeRatio = round1(
    clamp(
      (realHousePriceIdx / 100) * 5.8 -
        (p.urbanHouseholdIncomeGrowth - 4.0) * 0.28 -
        p.publicRentalShare * 0.015,
      2.6,
      13.5
    )
  );

  // 3. Exact Monthly Mortgage Annuity Amortization (Debt-Service Ratio / Cicilan % Pendapatan)
  const monthlyRate = effectiveMortgageRatePct / 100 / 12;
  const totalMonths = Math.round(p.mortgageTenorYears * 12);
  const monthlyPaymentFactor =
    monthlyRate > 0
      ? (monthlyRate * Math.pow(1 + monthlyRate, totalMonths)) /
        (Math.pow(1 + monthlyRate, totalMonths) - 1)
      : 1 / totalMonths;

  // Dual-earner / household credit qualification factor (0.76) reflects median urban KPR borrower capacity
  const loanToAnnualIncome = (p.ltvCapPct / 100) * priceToIncomeRatio * 0.76;
  const mortgageBurdenPct = round1(
    clamp(loanToAnnualIncome * monthlyPaymentFactor * 12 * 100, 11.0, 74.0)
  );

  const totalInterestPctOfLoan = round1(
    clamp((monthlyPaymentFactor * totalMonths - 1) * 100, 12.0, 260.0)
  );

  // 4. Backlog Reduction & Mortgage NPL Risk
  const backlogReductionRatePct = round1(
    clamp(
      newSupplyGrowthPct * 1.05 +
        p.publicRentalShare * 0.065 +
        p.todTransitConnectivity * 0.032 -
        Math.max(0, priceToIncomeRatio - 6.0) * 0.45 -
        Math.max(0, mortgageBurdenPct - 32.0) * 0.08,
      0.5,
      15.5
    )
  );

  const mortgageNplRiskPct = round1(
    clamp(
      1.6 +
        Math.max(0, mortgageBurdenPct - 28.0) * 0.145 +
        Math.max(0, p.ltvCapPct - 80) * 0.11 +
        Math.max(0, p.mortgageTenorYears - 20) * 0.055 +
        Math.max(0, p.mortgageInterestRate - 7.5) * 0.28 -
        p.urbanHouseholdIncomeGrowth * 0.22 -
        p.publicRentalShare * 0.018,
      0.9,
      16.0
    )
  );

  // 5. Overall Housing Affordability Index (0-100)
  const housingAffordabilityIdx = round1(
    clamp(
      96 -
        Math.max(0, priceToIncomeRatio - 3.0) * 5.2 -
        Math.max(0, mortgageBurdenPct - 20.0) * 0.72 +
        p.publicRentalShare * 0.18 +
        p.todTransitConnectivity * 0.14 +
        p.urbanHouseholdIncomeGrowth * 1.25,
      14,
      98
    )
  );

  // 6. 4 Housing Segments
  const rawSegments: HousingSegmentBreakdown[] = [
    {
      segmentId: "mbr_flpp",
      label: "MBR Subsidi (FLPP / Tapera)",
      description:
        "Rumah pertama masyarakat berpenghasilan rendah yang bertumpu pada subsidi bunga & kuota KPR.",
      affordabilityIdx: round1(
        clamp(
          housingAffordabilityIdx * 0.85 +
            p.flppSubsidyAllocation * 0.34 -
            inelasticityFactor * 14,
          15,
          96
        )
      ),
      monthlyBurdenPct: round1(
        clamp(mortgageBurdenPct * (0.82 - p.flppSubsidyAllocation * 0.003), 10, 62)
      ),
      supplyGrowthPct: round1(
        clamp(
          newSupplyGrowthPct * 0.92 + p.flppSubsidyAllocation * 0.02,
          0.6,
          13.0
        )
      ),
      structuralNote:
        "Efektif menekan cicilan MBR bila pasokan lahan tidak tersumbat spekulasi.",
    },
    {
      segmentId: "middle_commercial",
      label: "Kelas Menengah (KPR Komersial)",
      description:
        "Pekerja kota tanpa subsidi yang paling peka terhadap suku bunga pasar & batas LTV.",
      affordabilityIdx: round1(
        clamp(
          housingAffordabilityIdx * 0.92 -
            Math.max(0, p.mortgageInterestRate - 7.0) * 2.2 +
            p.zoningSupplyElasticity * 0.08,
          12,
          95
        )
      ),
      monthlyBurdenPct: round1(
        clamp(mortgageBurdenPct * 1.08, 12, 76)
      ),
      supplyGrowthPct: round1(
        clamp(
          newSupplyGrowthPct * 0.96 -
            Math.max(0, p.mortgageInterestRate - 8.0) * 0.25,
          0.5,
          12.5
        )
      ),
      structuralNote:
        "Sering terjepit di tengah (*missing middle*) ketika bunga tinggi & zonasi sempit.",
    },
    {
      segmentId: "urban_public_rental",
      label: "Sewa & Rusunawa Perkotaan",
      description:
        "Hunian sewa milik publik/koperasi untuk pekerja muda dan keluarga tanpa beban cicilan KPR.",
      affordabilityIdx: round1(
        clamp(
          52 +
            p.publicRentalShare * 0.56 +
            p.todTransitConnectivity * 0.16 -
            realHousePriceIdx * 0.08,
          20,
          98
        )
      ),
      monthlyBurdenPct: round1(
        clamp(26 - p.publicRentalShare * 0.18 + (realHousePriceIdx - 100) * 0.1, 10, 46)
      ),
      supplyGrowthPct: round1(
        clamp(1.2 + p.publicRentalShare * 0.11 + p.zoningSupplyElasticity * 0.03, 0.8, 14.0)
      ),
      structuralNote:
        "Menjadi katup pengaman keterjangkauan tanpa memicu risiko kredit rumah tangga.",
    },
    {
      segmentId: "tod_apartment",
      label: "Apartemen & Hunian TOD",
      description:
        "Hunian vertikal kepadatan tinggi di sekitar simpul MRT/LRT/KRL yang menghemat biaya komuter.",
      affordabilityIdx: round1(
        clamp(
          42 +
            p.todTransitConnectivity * 0.36 +
            p.zoningSupplyElasticity * 0.24 -
            p.constructionCostInflation * 1.1,
          18,
          97
        )
      ),
      monthlyBurdenPct: round1(
        clamp(mortgageBurdenPct * 0.94 - p.todTransitConnectivity * 0.05, 11, 68)
      ),
      supplyGrowthPct: round1(
        clamp(
          1.0 +
            p.zoningSupplyElasticity * 0.055 +
            p.todTransitConnectivity * 0.045 -
            p.constructionCostInflation * 0.18,
          0.5,
          14.5
        )
      ),
      structuralNote:
        "KLB tinggi di simpul transit menggandakan unit baru sekaligus memangkas ongkos transport.",
    },
  ];

  // 7. 12-Year Dynamic Trajectory (Active Policy vs Rigid-Zoning Status Quo)
  const timeline: HousingTimelinePoint[] = [];
  for (let y = 1; y <= 12; y++) {
    const tNorm = (y - 1) / 11;
    const supplyDividend =
      tNorm *
      ((p.zoningSupplyElasticity - 40) * 0.22 +
        p.landSpeculationTax * 0.85 -
        p.constructionCostInflation * 0.45);
    const activePrice = round1(
      clamp(realHousePriceIdx - supplyDividend, 62, 205)
    );
    const rigidPrice = round1(
      clamp(
        realHousePriceIdx +
          4.0 +
          tNorm * (14.5 + p.flppSubsidyAllocation * 0.22 + p.constructionCostInflation * 0.9),
        85,
        245
      )
    );
    const activeStock = round1(
      clamp(100 * Math.pow(1 + newSupplyGrowthPct / 100, y - 1), 100, 320)
    );
    const rigidStock = round1(
      clamp(100 * Math.pow(1 + Math.max(0.8, newSupplyGrowthPct * 0.48) / 100, y - 1), 100, 210)
    );
    const cumBacklog = round1(
      clamp(backlogReductionRatePct * y * 0.72, 2.0, 96.0)
    );

    timeline.push({
      year: y,
      label: `Thn ${y}`,
      realHousePriceIdx: activePrice,
      rigidZoningPriceIdx: rigidPrice,
      cumulativeBacklogClearedPct: cumBacklog,
      housingStockIdx: activeStock,
      rigidZoningStockIdx: rigidStock,
    });
  }

  // 8. Market Status Classification
  let housingMarketStatus: HousingMarketStatus;
  if (
    housingAffordabilityIdx >= 68 &&
    priceToIncomeRatio <= 5.4 &&
    mortgageBurdenPct <= 30.0
  ) {
    housingMarketStatus = "Pasar Terjangkau & Backlog Menyusut";
  } else if (
    priceToIncomeRatio >= 6.8 &&
    p.zoningSupplyElasticity < 35 &&
    p.flppSubsidyAllocation >= 25
  ) {
    housingMarketStatus = "Inflasi Harga & Ketimpangan Keterjangkauan";
  } else if (
    mortgageBurdenPct >= 36.5 ||
    backlogReductionRatePct < 4.5 ||
    housingAffordabilityIdx < 48
  ) {
    housingMarketStatus = "Krisis Backlog & Beban Cicilan KPR";
  } else {
    housingMarketStatus = "Keseimbangan Transisi Terkendali";
  }

  let policySummary: string;
  if (housingMarketStatus === "Pasar Terjangkau & Backlog Menyusut") {
    policySummary =
      "Elastisitas zonasi tinggi, hunian berbasis transit (TOD), dan pasokan sewa publik menekan rasio harga-pendapatan di bawah 5,4x serta mempercepat pengikisan backlog hunian.";
  } else if (housingMarketStatus === "Keseimbangan Transisi Terkendali") {
    policySummary =
      "Keterjangkauan berada di zona transisi cukup stabil, namun penguatan pasokan vertikal TOD dan pajak lahan menganggur diperlukan agar harga tidak kembali menyalip pendapatan.";
  } else if (housingMarketStatus === "Inflasi Harga & Ketimpangan Keterjangkauan") {
    policySummary =
      "Subsidi KPR atau pelonggaran LTV di tengah zonasi lahan yang kaku terkapitalisasi menjadi lonjakan harga rumah dan memperlebar rasio harga-pendapatan.";
  } else {
    policySummary =
      "Tingginya suku bunga KPR, beban cicilan melampaui ambang 35% pendapatan, atau konstruksi yang melambat menghambat pengurangan backlog dan meningkatkan risiko gagal bayar.";
  }

  return {
    priceToIncomeRatio,
    mortgageBurdenPct,
    backlogReductionRatePct,
    housingAffordabilityIdx,
    newSupplyGrowthPct,
    mortgageNplRiskPct,
    realHousePriceIdx,
    effectiveMortgageRatePct,
    totalInterestPctOfLoan,
    housingMarketStatus,
    segments: rawSegments,
    timeline,
    policySummary,
  };
}

export function buildMortgageRateSweep(
  baseParams: HousingMortgageParams
): MortgageRateSweepPoint[] {
  const rates = [3.0, 4.5, 6.0, 7.5, 9.0, 10.5, 12.0, 14.0];
  return rates.map((rate) => {
    const sim = runHousingMortgageSimulation({
      ...baseParams,
      mortgageInterestRate: rate,
    });
    return {
      mortgageInterestRate: rate,
      realHousePriceIdx: sim.realHousePriceIdx,
      mortgageBurdenPct: sim.mortgageBurdenPct,
      newSupplyGrowthPct: sim.newSupplyGrowthPct,
    };
  });
}

export function buildZoningSubsidySweep(
  baseParams: HousingMortgageParams
): ZoningSubsidySweepPoint[] {
  const elasticities = [15, 25, 38, 50, 62, 74, 85, 95];
  return elasticities.map((z) => {
    const simHigh = runHousingMortgageSimulation({
      ...baseParams,
      zoningSupplyElasticity: z,
      flppSubsidyAllocation: 48,
    });
    const simLow = runHousingMortgageSimulation({
      ...baseParams,
      zoningSupplyElasticity: z,
      flppSubsidyAllocation: 10,
    });
    return {
      zoningSupplyElasticity: z,
      priceHighSubsidyIdx: simHigh.realHousePriceIdx,
      priceLowSubsidyIdx: simLow.realHousePriceIdx,
      supplyHighSubsidyPct: simHigh.newSupplyGrowthPct,
      supplyLowSubsidyPct: simLow.newSupplyGrowthPct,
    };
  });
}

export function buildTenorLtvSweep(
  baseParams: HousingMortgageParams
): TenorLtvSweepPoint[] {
  const tenors = [10, 15, 20, 25, 30, 35];
  return tenors.map((tenor) => {
    const sim = runHousingMortgageSimulation({
      ...baseParams,
      mortgageTenorYears: tenor,
    });
    return {
      mortgageTenorYears: tenor,
      mortgageBurdenPct: sim.mortgageBurdenPct,
      totalInterestPctOfLoan: sim.totalInterestPctOfLoan,
      mortgageNplRiskPct: sim.mortgageNplRiskPct,
    };
  });
}

export function loadSavedHousingScenarios(): SavedHousingScenario[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_HOUSING_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveHousingScenario(
  name: string,
  activeCase: HousingCaseStudy,
  params: HousingMortgageParams,
  result: HousingMortgageResult
): SavedHousingScenario[] {
  const existing = loadSavedHousingScenarios();
  const nextItem: SavedHousingScenario = {
    id: `housing_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name,
    caseId: activeCase.id,
    caseLabel: activeCase.shortLabel,
    params: { ...params },
    priceToIncomeRatio: result.priceToIncomeRatio,
    mortgageBurdenPct: result.mortgageBurdenPct,
    backlogReductionRatePct: result.backlogReductionRatePct,
    housingAffordabilityIdx: result.housingAffordabilityIdx,
    housingMarketStatus: result.housingMarketStatus,
    createdAt: new Date().toISOString(),
  };
  const updated = [nextItem, ...existing].slice(0, 6);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_HOUSING_KEY, JSON.stringify(updated));
    } catch {
      // ignore storage quota errors
    }
  }
  return updated;
}

export function deleteHousingScenario(id: string): SavedHousingScenario[] {
  const next = loadSavedHousingScenarios().filter((s) => s.id !== id);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_HOUSING_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }
  return next;
}

export function clearHousingScenarios(): SavedHousingScenario[] {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(STORAGE_HOUSING_KEY);
    } catch {
      // ignore storage errors
    }
  }
  return [];
}
