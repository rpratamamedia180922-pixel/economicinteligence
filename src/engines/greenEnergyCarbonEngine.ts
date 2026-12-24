export interface GreenEnergyCarbonParams {
  carbonPriceUsdPerT: number; // 0 - 120 USD/tCO2e harga izin emisi / pajak karbon
  etsCapStrictnessPct: number; // 0 - 55 % pemangkasan kuota izin gratis terhadap BAU
  ebtSubsidyPct: number; // 0 - 45 % subsidi CAPEX / insentif tarif EBT
  costOfCapitalPct: number; // 4 - 14 % WACC proyek EBT (blended finance vs pasar)
  coalPhaseOutPct: number; // 0 - 75 % porsi pensiun dini PLTU & co-firing
  gridStorageIdx: number; // 15 - 95 poin kesiapan BESS & interkoneksi grid
  afoluEnforcementIdx: number; // 15 - 95 poin integritas lahan gambut & kredit karbon
  cbamExposurePct: number; // 0 - 80 % eksposur ekspor industri ke pajak karbon perbatasan
  revenueRecyclingEbtPct: number; // 0 - 100 % daur ulang penerimaan karbon ke EBT & grid
  horizonYears: number; // 5 - 25 tahun horizon proyeksi transisi
}

export type GreenTransitionStatus =
  | "Transisi Seimbang & Berkelanjutan"
  | "Dekomposisi Agresif & Surplus Karbon"
  | "Beban Fiskal Subsidi Tinggi"
  | "Transisi Lambat & Risiko CBAM";

export type MacCategory = "Efisiensi" | "EBT & Grid" | "AFOLU" | "Industri & PLTU";

export interface MacWedge {
  id: string;
  label: string;
  shortLabel: string;
  category: MacCategory;
  baseCostUsdPerT: number;
  effectiveCostUsdPerT: number;
  abatementPotentialMt: number;
  cumStartMt: number;
  cumEndMt: number;
  isAdopted: boolean;
  adoptedMt: number;
  annualCostUsdB: number;
  mechanismNote: string;
}

export interface SectorCarbonBalance {
  sectorId: "power" | "cement_steel" | "nickel_smelter" | "transport" | "afolu_offsets";
  label: string;
  baselineMt: number;
  allowanceMt: number;
  abatedMt: number;
  netMt: number;
  balanceMt: number; // > 0 penjual kredit, < 0 pembeli izin
  netCashflowUsdB: number;
  roleLabel: "Penjual Kredit" | "Pembeli Izin" | "Seimbang";
}

export interface TransitionYearPoint {
  year: number;
  bauMt: number;
  netEmissionsMt: number;
  ebtSharePct: number;
  coalSharePct: number;
  cumulativeAbatedMt: number;
  carbonPricePathUsd: number;
}

export interface CarbonMarketSummary {
  bauEmissionsMt: number;
  etsCapMt: number;
  totalAbatedMt: number;
  netEmissionsMt: number;
  abatementSharePct: number;
  impliedClearingPriceUsd: number;
  tradedVolumeMt: number;
  marketRevenueUsdB: number;
  subsidyCostUsdB: number;
  recycledToEbtUsdB: number;
  householdTransferUsdB: number;
  netFiscalBalanceUsdB: number;
  cbamPenaltyUsdB: number;
  cbamAvoidedUsdB: number;
  totalAbatementCostUsdB: number;
  avoidedClimateDamageUsdB: number;
  netSocialBenefitUsdB: number;
  ebtSharePct: number;
  coalSharePct: number;
  avgAbatementCostUsdPerT: number;
}

export interface GreenEnergyCarbonResult {
  status: GreenTransitionStatus;
  policySummary: string;
  macCurve: MacWedge[];
  sectors: SectorCarbonBalance[];
  trajectory: TransitionYearPoint[];
  market: CarbonMarketSummary;
}

export interface GreenCaseStudy {
  id: string;
  shortLabel: string;
  episode: string;
  categoryTag: "Transisi Indonesia" | "Benchmark Global";
  period: string;
  contextSummary: string;
  structuralLesson: string;
  defaultParams: GreenEnergyCarbonParams;
}

export interface GreenPreset {
  id: string;
  label: string;
  description: string;
  params: GreenEnergyCarbonParams;
}

export interface SavedGreenScenario {
  id: string;
  name: string;
  caseId: string;
  caseLabel: string;
  params: GreenEnergyCarbonParams;
  totalAbatedMt: number;
  ebtSharePct: number;
  netFiscalBalanceUsdB: number;
  impliedClearingPriceUsd: number;
  status: GreenTransitionStatus;
  createdAt: string;
}

export interface CarbonPriceSweepPoint {
  carbonPriceUsdPerT: number;
  totalAbatedMt: number;
  abatementSharePct: number;
  ebtSharePct: number;
  netFiscalBalanceUsdB: number;
}

export interface EbtSubsidySweepPoint {
  ebtSubsidyPct: number;
  ebtSharePct: number;
  totalAbatedMt: number;
  subsidyCostUsdB: number;
  netFiscalBalanceUsdB: number;
}

export interface WaccTransitionSweepPoint {
  costOfCapitalPct: number;
  ebtSharePct: number;
  impliedClearingPriceUsd: number;
  totalAbatementCostUsdB: number;
  netSocialBenefitUsdB: number;
}

const STORAGE_GREEN_KEY = "ei_green_energy_carbon_scenarios_v1";
const BAU_EMISSIONS_MT = 820; // Baseline emissions scope (ketenagalistrikan, industri, transportasi, gambut/AFOLU)
const SCC_REFERENCE_USD = 55; // Social cost of carbon acuan USD/tCO2e

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

function round2(v: number): number {
  return Math.round(v * 100) / 100;
}

export const DEFAULT_GREEN_PARAMS: GreenEnergyCarbonParams = {
  carbonPriceUsdPerT: 26,
  etsCapStrictnessPct: 26,
  ebtSubsidyPct: 18,
  costOfCapitalPct: 7.5,
  coalPhaseOutPct: 32,
  gridStorageIdx: 58,
  afoluEnforcementIdx: 60,
  cbamExposurePct: 38,
  revenueRecyclingEbtPct: 65,
  horizonYears: 15,
};

export const GREEN_PRESETS: GreenPreset[] = [
  {
    id: "current_baseline",
    label: "IDXCarbon Awal & Transisi Lambat",
    description:
      "Harga karbon rendah (USD 10/tCO₂e), kuota izin gratis besar, dan biaya modal EBT masih mahal (10,5%) sehingga pensiun dini PLTU berjalan lambat dan risiko CBAM tinggi.",
    params: {
      carbonPriceUsdPerT: 10,
      etsCapStrictnessPct: 10,
      ebtSubsidyPct: 6,
      costOfCapitalPct: 10.5,
      coalPhaseOutPct: 10,
      gridStorageIdx: 38,
      afoluEnforcementIdx: 42,
      cbamExposurePct: 48,
      revenueRecyclingEbtPct: 35,
      horizonYears: 15,
    },
  },
  {
    id: "jetp_accelerated",
    label: "Akselerasi JETP & Blended Finance",
    description:
      "Pembiayaan murah menurunkan WACC ke 6,0%, dipadukan harga karbon moderat (USD 34/tCO₂e) dan interkoneksi grid kuat sehingga porsi EBT melompat tanpa membebani APBN.",
    params: {
      carbonPriceUsdPerT: 34,
      etsCapStrictnessPct: 32,
      ebtSubsidyPct: 20,
      costOfCapitalPct: 6.0,
      coalPhaseOutPct: 45,
      gridStorageIdx: 76,
      afoluEnforcementIdx: 72,
      cbamExposurePct: 38,
      revenueRecyclingEbtPct: 75,
      horizonYears: 15,
    },
  },
  {
    id: "subsidy_heavy_fiscal",
    label: "Subsidi EBT Besar Tanpa Harga Karbon",
    description:
      "Mengandalkan subsidi CAPEX EBT hingga 42% sementara harga karbon hanya USD 4/tCO₂e. Abatement meningkat terbatas, namun defisit fiskal subsidi membengkak tajam.",
    params: {
      carbonPriceUsdPerT: 4,
      etsCapStrictnessPct: 6,
      ebtSubsidyPct: 42,
      costOfCapitalPct: 8.8,
      coalPhaseOutPct: 22,
      gridStorageIdx: 52,
      afoluEnforcementIdx: 48,
      cbamExposurePct: 42,
      revenueRecyclingEbtPct: 85,
      horizonYears: 15,
    },
  },
  {
    id: "strict_ets_cbam",
    label: "ETS Ketat & Harga Karbon Tinggi",
    description:
      "Cap ETS memangkas 50% izin gratis dengan harga USD 86/tCO₂e. Mendorong adopsi teknologi berat seperti PLTB lepas pantai, CCUS, dan hidrogen hijau.",
    params: {
      carbonPriceUsdPerT: 86,
      etsCapStrictnessPct: 50,
      ebtSubsidyPct: 16,
      costOfCapitalPct: 6.2,
      coalPhaseOutPct: 65,
      gridStorageIdx: 84,
      afoluEnforcementIdx: 82,
      cbamExposurePct: 65,
      revenueRecyclingEbtPct: 60,
      horizonYears: 20,
    },
  },
];

export const GREEN_CASE_STUDIES: GreenCaseStudy[] = [
  {
    id: "idn_jetp_ruptl",
    shortLabel: "RI JETP & RUPTL",
    episode: "Indonesia — Akselerasi JETP & Pensiun Dini PLTU Jawa–Bali",
    categoryTag: "Transisi Indonesia",
    period: "2023–2040",
    contextSummary:
      "Komitmen pendanaan transisi berkeadilan (JETP) menargetkan penurunan puncak emisi ketenagalistrikan lewat pensiun dini PLTU, penambahan PLTS/panas bumi, dan penguatan jaringan transmisi.",
    structuralLesson:
      "Menurunkan WACC dari ~10% ke ~6% lewat blended finance jauh lebih efektif memangkas MAC EBT dibanding subsidi CAPEX tinggi semata.",
    defaultParams: { ...DEFAULT_GREEN_PARAMS },
  },
  {
    id: "idn_idxcarbon_pltu",
    shortLabel: "RI IDXCarbon & PLTU",
    episode: "Indonesia — Bursa IDXCarbon & Cap-and-Trade Ketenagalistrikan",
    categoryTag: "Transisi Indonesia",
    period: "2023–2030",
    contextSummary:
      "Skema Persetujuan Teknis Batas Atas Emisi (PTBAE-PU) mulai menghubungkan PLTU batu bara dengan pasar karbon domestik serta kredit offset berbasis kehutanan dan energi bersih.",
    structuralLesson:
      "Selama batas izin gratis masih longgar dan harga kredit rendah, insentif riil mengganti batu bara dengan EBT tetap terbatas.",
    defaultParams: {
      carbonPriceUsdPerT: 14,
      etsCapStrictnessPct: 16,
      ebtSubsidyPct: 10,
      costOfCapitalPct: 9.2,
      coalPhaseOutPct: 18,
      gridStorageIdx: 48,
      afoluEnforcementIdx: 55,
      cbamExposurePct: 28,
      revenueRecyclingEbtPct: 50,
      horizonYears: 10,
    },
  },
  {
    id: "idn_nickel_smelter",
    shortLabel: "RI Nikel & CBAM",
    episode: "Indonesia — Kawasan Industri Nikel, Captive Coal & Risiko EU CBAM",
    categoryTag: "Transisi Indonesia",
    period: "2024–2035",
    contextSummary:
      "Ekspansi smelter nikel, aluminium, dan baja meningkatkan emisi captive PLTU. Eksposur terhadap pajak karbon perbatasan (CBAM) menuntut pasokan listrik bersih agar ekspor tetap kompetitif.",
    structuralLesson:
      "Menetapkan harga karbon domestik setara atau mendekati CBAM mencegah transfer pendapatan pajak ke negara importir.",
    defaultParams: {
      carbonPriceUsdPerT: 38,
      etsCapStrictnessPct: 34,
      ebtSubsidyPct: 22,
      costOfCapitalPct: 6.8,
      coalPhaseOutPct: 40,
      gridStorageIdx: 68,
      afoluEnforcementIdx: 58,
      cbamExposurePct: 72,
      revenueRecyclingEbtPct: 80,
      horizonYears: 15,
    },
  },
  {
    id: "idn_geothermal_outer",
    shortLabel: "RI Panas Bumi & Hidro",
    episode: "Indonesia — Potensi Panas Bumi, Hidro & Transmisi Antarpulau",
    categoryTag: "Transisi Indonesia",
    period: "2024–2045",
    contextSummary:
      "Sumber daya panas bumi dan hidro terbesar berada di luar pusat beban Jawa–Bali. Risiko eksplorasi hulu dan biaya transmisi bawah laut menentukan keekonomian per tCO₂e.",
    structuralLesson:
      "Investasi grid dan baterai (BESS) menurunkan biaya curtailment sekaligus mendorong efisiensi seluruh wedge EBT pada kurva MAC.",
    defaultParams: {
      carbonPriceUsdPerT: 28,
      etsCapStrictnessPct: 28,
      ebtSubsidyPct: 26,
      costOfCapitalPct: 6.5,
      coalPhaseOutPct: 36,
      gridStorageIdx: 82,
      afoluEnforcementIdx: 65,
      cbamExposurePct: 30,
      revenueRecyclingEbtPct: 85,
      horizonYears: 20,
    },
  },
  {
    id: "glb_eu_ets_cbam",
    shortLabel: "Global EU ETS & CBAM",
    episode: "Uni Eropa — EU ETS Harga Tinggi, Lelang Izin & CBAM",
    categoryTag: "Benchmark Global",
    period: "2018–2035",
    contextSummary:
      "Uni Eropa menurunkan alokasi izin gratis secara sistematis, mendorong harga karbon tinggi, dan mendaur ulang dana lelang ke Innovation Fund untuk dekarbonisasi industri berat.",
    structuralLesson:
      "Sinyal harga karbon yang kredibel dan ketat membuat proyek CCS, bayu lepas pantai, serta efisiensi berat menjadi layak secara ekonomi.",
    defaultParams: {
      carbonPriceUsdPerT: 88,
      etsCapStrictnessPct: 52,
      ebtSubsidyPct: 16,
      costOfCapitalPct: 5.5,
      coalPhaseOutPct: 68,
      gridStorageIdx: 86,
      afoluEnforcementIdx: 84,
      cbamExposurePct: 62,
      revenueRecyclingEbtPct: 68,
      horizonYears: 20,
    },
  },
  {
    id: "glb_china_ets_solar",
    shortLabel: "Global China ETS & EBT",
    episode: "Tiongkok — ETS Nasional Berbasis Intensitas & Ledakan Skala Surya",
    categoryTag: "Benchmark Global",
    period: "2021–2035",
    contextSummary:
      "Tiongkok menggabungkan pasar karbon awal berharga moderat dengan subsidi manufaktur EBT skala raksasa, transmisi UHV, dan biaya modal domestik yang rendah.",
    structuralLesson:
      "Kombinasi biaya modal rendah dan kapasitas grid masif sanggup menekan kurva biaya EBT jauh di bawah biaya PLTU baru dalam satu dekade.",
    defaultParams: {
      carbonPriceUsdPerT: 18,
      etsCapStrictnessPct: 22,
      ebtSubsidyPct: 34,
      costOfCapitalPct: 5.2,
      coalPhaseOutPct: 30,
      gridStorageIdx: 88,
      afoluEnforcementIdx: 62,
      cbamExposurePct: 45,
      revenueRecyclingEbtPct: 90,
      horizonYears: 15,
    },
  },
];

interface RawWedgeDef {
  id: string;
  label: string;
  shortLabel: string;
  category: MacCategory;
  baseCost: number;
  basePotentialMt: number;
  waccSensitivity: number; // USD/t per 1 pp above/below 8%
  subsidySensitivity: number; // fraction of positive cost offset by EBT subsidy
  gridPenaltyFactor: number; // sensitivity to weak BESS/grid (<60)
  mechanismNote: string;
}

const RAW_MAC_WEDGES: RawWedgeDef[] = [
  {
    id: "industrial_efficiency",
    label: "Efisiensi Energi Industri",
    shortLabel: "Efisiensi Ind.",
    category: "Efisiensi",
    baseCost: -28,
    basePotentialMt: 34,
    waccSensitivity: 0.4,
    subsidySensitivity: 0,
    gridPenaltyFactor: 0,
    mechanismNote: "Penghematan bahan bakar & boiler langsung menghasilkan laba bersih negatif-biaya.",
  },
  {
    id: "buildings_led",
    label: "Bangunan Hijau & LED",
    shortLabel: "Bangunan LED",
    category: "Efisiensi",
    baseCost: -16,
    basePotentialMt: 22,
    waccSensitivity: 0.5,
    subsidySensitivity: 0.1,
    gridPenaltyFactor: 0,
    mechanismNote: "Peremajaan pendingin & pencahayaan memangkas beban puncak dan tagihan listrik.",
  },
  {
    id: "afolu_peatland",
    label: "Restorasi Gambut & AFOLU",
    shortLabel: "Gambut/AFOLU",
    category: "AFOLU",
    baseCost: 11,
    basePotentialMt: 70,
    waccSensitivity: 0.3,
    subsidySensitivity: 0,
    gridPenaltyFactor: 0,
    mechanismNote: "Biaya marjinal rendah, namun kredibilitas kredit bergantung pada penegakan hukum.",
  },
  {
    id: "solar_rooftop",
    label: "PLTS Atap & Komersial",
    shortLabel: "PLTS Atap",
    category: "EBT & Grid",
    baseCost: 14,
    basePotentialMt: 26,
    waccSensitivity: 1.6,
    subsidySensitivity: 0.55,
    gridPenaltyFactor: 0.25,
    mechanismNote: "Kompetitif di sektor komersial-industri bila kuota ekspor & WACC mendukung.",
  },
  {
    id: "solar_utility",
    label: "PLTS Skala Utilitas",
    shortLabel: "PLTS Utilitas",
    category: "EBT & Grid",
    baseCost: 22,
    basePotentialMt: 52,
    waccSensitivity: 2.1,
    subsidySensitivity: 0.65,
    gridPenaltyFactor: 0.42,
    mechanismNote: "Sangat sensitif terhadap biaya modal (WACC) dan penyimpanan baterai (BESS).",
  },
  {
    id: "biomass_cofiring",
    label: "Co-firing Biomassa PLTU",
    shortLabel: "Biomassa PLTU",
    category: "Industri & PLTU",
    baseCost: 26,
    basePotentialMt: 30,
    waccSensitivity: 0.7,
    subsidySensitivity: 0.25,
    gridPenaltyFactor: 0.05,
    mechanismNote: "Substitusi cepat di PLTU eksisting dengan risiko rantai pasok pelet kayu.",
  },
  {
    id: "geothermal_hydro",
    label: "Panas Bumi & Hidro",
    shortLabel: "Panas Bumi",
    category: "EBT & Grid",
    baseCost: 31,
    basePotentialMt: 44,
    waccSensitivity: 2.6,
    subsidySensitivity: 0.6,
    gridPenaltyFactor: 0.28,
    mechanismNote: "Pasokan baseload bersih; membutuhkan de-risking eksplorasi & transmisi antarpulau.",
  },
  {
    id: "ev_transport",
    label: "Elektrifikasi EV & Transit",
    shortLabel: "EV & Transit",
    category: "Efisiensi",
    baseCost: 40,
    basePotentialMt: 28,
    waccSensitivity: 1.2,
    subsidySensitivity: 0.35,
    gridPenaltyFactor: 0.15,
    mechanismNote: "Manfaat emisi meningkat seiring turunnya intensitas karbon jaringan listrik.",
  },
  {
    id: "early_coal_retirement",
    label: "Pensiun Dini PLTU (JETP)",
    shortLabel: "Pensiun PLTU",
    category: "Industri & PLTU",
    baseCost: 48,
    basePotentialMt: 68,
    waccSensitivity: 3.1,
    subsidySensitivity: 0.4,
    gridPenaltyFactor: 0.5,
    mechanismNote: "Pembiayaan lunak menurunkan biaya buyout kontrak PPA PLTU secara drastis.",
  },
  {
    id: "offshore_wind_bess",
    label: "Bayu Lepas Pantai & BESS",
    shortLabel: "PLTB + BESS",
    category: "EBT & Grid",
    baseCost: 62,
    basePotentialMt: 34,
    waccSensitivity: 3.2,
    subsidySensitivity: 0.65,
    gridPenaltyFactor: 0.55,
    mechanismNote: "Potensi energi besar untuk industri berat saat biaya baterai terus turun.",
  },
  {
    id: "ccus_green_h2",
    label: "CCUS & Hidrogen Hijau",
    shortLabel: "CCUS & H₂",
    category: "Industri & PLTU",
    baseCost: 90,
    basePotentialMt: 26,
    waccSensitivity: 2.8,
    subsidySensitivity: 0.45,
    gridPenaltyFactor: 0.3,
    mechanismNote: "Solusi hard-to-abate (semen, baja, smelter) yang baru layak pada harga karbon tinggi.",
  },
];

export function runGreenEnergyCarbonSimulation(
  raw: GreenEnergyCarbonParams
): GreenEnergyCarbonResult {
  const p: GreenEnergyCarbonParams = {
    carbonPriceUsdPerT: clamp(raw.carbonPriceUsdPerT, 0, 120),
    etsCapStrictnessPct: clamp(raw.etsCapStrictnessPct, 0, 55),
    ebtSubsidyPct: clamp(raw.ebtSubsidyPct, 0, 45),
    costOfCapitalPct: clamp(raw.costOfCapitalPct, 4, 14),
    coalPhaseOutPct: clamp(raw.coalPhaseOutPct, 0, 75),
    gridStorageIdx: clamp(raw.gridStorageIdx, 15, 95),
    afoluEnforcementIdx: clamp(raw.afoluEnforcementIdx, 15, 95),
    cbamExposurePct: clamp(raw.cbamExposurePct, 0, 80),
    revenueRecyclingEbtPct: clamp(raw.revenueRecyclingEbtPct, 0, 100),
    horizonYears: Math.round(clamp(raw.horizonYears, 5, 25)),
  };

  const waccDelta = p.costOfCapitalPct - 8.0; // positive = pricier than 8% ref
  const gridGap = (60 - p.gridStorageIdx) / 20; // >0 if grid weaker than 60, <0 if stronger
  const subsidyFactor = p.ebtSubsidyPct / 100;

  // Build effective MAC wedges
  const computedWedges: Array<
    Omit<MacWedge, "cumStartMt" | "cumEndMt">
  > = RAW_MAC_WEDGES.map((def) => {
    let potential = def.basePotentialMt;
    if (def.id === "early_coal_retirement" || def.id === "biomass_cofiring") {
      potential = round1(def.basePotentialMt * (0.45 + (p.coalPhaseOutPct / 75) * 0.95));
    } else if (def.id === "afolu_peatland") {
      potential = round1(def.basePotentialMt * (0.5 + (p.afoluEnforcementIdx / 100) * 0.65));
    } else if (def.category === "EBT & Grid") {
      potential = round1(def.basePotentialMt * (0.78 + (p.gridStorageIdx / 100) * 0.42));
    }

    let cost = def.baseCost + waccDelta * def.waccSensitivity + gridGap * 11 * def.gridPenaltyFactor;
    if (def.id === "afolu_peatland") {
      // Weak enforcement raises verification/leakage risk premium
      cost += (65 - p.afoluEnforcementIdx) * 0.22;
    }
    if (cost > 0 && def.subsidySensitivity > 0) {
      cost = cost * (1 - subsidyFactor * def.subsidySensitivity * 1.1);
    }
    const effectiveCostUsdPerT = round1(clamp(cost, -42, 130));

    // Adopted if negative-cost or below carbon price (with partial ramp near threshold)
    const isAdopted =
      effectiveCostUsdPerT <= 0 || effectiveCostUsdPerT <= p.carbonPriceUsdPerT;
    const partialShare =
      isAdopted
        ? 1
        : effectiveCostUsdPerT <= p.carbonPriceUsdPerT + 6
        ? clamp((p.carbonPriceUsdPerT + 6 - effectiveCostUsdPerT) / 6 * 0.35, 0, 0.35)
        : 0;
    const adoptedMt = round1(potential * partialShare);
    const annualCostUsdB = round2((adoptedMt * effectiveCostUsdPerT) / 1000);

    return {
      id: def.id,
      label: def.label,
      shortLabel: def.shortLabel,
      category: def.category,
      baseCostUsdPerT: def.baseCost,
      effectiveCostUsdPerT,
      abatementPotentialMt: potential,
      isAdopted,
      adoptedMt,
      annualCostUsdB,
      mechanismNote: def.mechanismNote,
    };
  });

  // Sort strictly ascending by effective MAC (merit-order curve)
  computedWedges.sort((a, b) => a.effectiveCostUsdPerT - b.effectiveCostUsdPerT);

  // Assign cumulative X intervals
  let cursor = 0;
  const macCurve: MacWedge[] = computedWedges.map((w) => {
    const cumStartMt = round1(cursor);
    const cumEndMt = round1(cursor + w.abatementPotentialMt);
    cursor = cumEndMt;
    return {
      ...w,
      cumStartMt,
      cumEndMt,
    };
  });

  // ETS Cap & Clearing Price
  const etsCapMt = round1(BAU_EMISSIONS_MT * (1 - p.etsCapStrictnessPct / 100));
  const requiredByCapMt = Math.max(0, round1(BAU_EMISSIONS_MT - etsCapMt));

  // Implied clearing price from MAC curve to hit requiredByCapMt
  let impliedClearingPriceUsd = 0;
  for (const w of macCurve) {
    if (w.cumEndMt >= requiredByCapMt) {
      impliedClearingPriceUsd = Math.max(0, round1(w.effectiveCostUsdPerT));
      break;
    }
    impliedClearingPriceUsd = Math.max(0, round1(w.effectiveCostUsdPerT));
  }

  // Realized abatement comes from price-driven adoption + small cap compliance response
  const priceAbatedMt = macCurve.reduce((acc, w) => acc + w.adoptedMt, 0);
  const capComplianceBoost =
    requiredByCapMt > priceAbatedMt
      ? (requiredByCapMt - priceAbatedMt) * 0.28
      : 0;
  const totalAbatedMt = round1(clamp(priceAbatedMt + capComplianceBoost, 0, cursor));
  const netEmissionsMt = round1(Math.max(80, BAU_EMISSIONS_MT - totalAbatedMt));
  const abatementSharePct = round1((totalAbatedMt / BAU_EMISSIONS_MT) * 100);

  // Total abatement cost (gross cost across adopted wedges)
  const totalAbatementCostUsdB = round2(
    macCurve.reduce((acc, w) => acc + w.annualCostUsdB, 0) +
      (capComplianceBoost * Math.max(impliedClearingPriceUsd, p.carbonPriceUsdPerT)) / 1000
  );
  const avgAbatementCostUsdPerT =
    totalAbatedMt > 0 ? round1((totalAbatementCostUsdB * 1000) / totalAbatedMt) : 0;

  // Power Mix (EBT vs Coal share)
  const ebtAbated = macCurve
    .filter((w) => w.category === "EBT & Grid")
    .reduce((acc, w) => acc + w.adoptedMt, 0);
  const coalAbated = macCurve
    .filter((w) => w.id === "early_coal_retirement" || w.id === "biomass_cofiring")
    .reduce((acc, w) => acc + w.adoptedMt, 0);

  const ebtSharePct = round1(
    clamp(14 + ebtAbated * 0.24 + coalAbated * 0.14 + p.ebtSubsidyPct * 0.18 + (p.gridStorageIdx - 50) * 0.12, 12, 88)
  );
  const coalSharePct = round1(
    clamp(66 - coalAbated * 0.38 - ebtAbated * 0.15 - p.coalPhaseOutPct * 0.18, 6, 72)
  );

  // Fiscal flows (Carbon Revenue vs EBT Subsidy Cost)
  // Auctioned share rises with cap strictness (e.g., 25%..85%)
  const auctionShare = clamp(0.25 + (p.etsCapStrictnessPct / 55) * 0.6, 0.25, 0.85);
  const marketRevenueUsdB = round2(
    (netEmissionsMt * auctionShare * p.carbonPriceUsdPerT) / 1000
  );

  // Subsidy fiscal cost scales non-linearly with ebtSubsidyPct and adopted EBT volume
  const ebtDeployedScale = 0.7 + ebtAbated / 120;
  const subsidyCostUsdB = round2(
    (p.ebtSubsidyPct / 100) * 14.5 * ebtDeployedScale +
      Math.max(0, p.ebtSubsidyPct - 25) * 0.12
  );
  const recycledToEbtUsdB = round2(
    marketRevenueUsdB * (p.revenueRecyclingEbtPct / 100)
  );
  const householdTransferUsdB = round2(marketRevenueUsdB - recycledToEbtUsdB);
  const netFiscalBalanceUsdB = round2(marketRevenueUsdB - subsidyCostUsdB);

  // CBAM Exposure (EU reference ~USD 85/tCO2e on covered export intensity)
  const coveredExportMt = 120 * (p.cbamExposurePct / 100);
  const euRefPrice = 85;
  const priceGap = Math.max(0, euRefPrice - p.carbonPriceUsdPerT);
  const exportIntensityReduction = clamp(abatementSharePct / 75, 0, 0.75);
  const cbamPenaltyUsdB = round2(
    (coveredExportMt * (1 - exportIntensityReduction) * priceGap) / 1000
  );
  const baselineCbamPenaltyUsdB = (coveredExportMt * euRefPrice) / 1000;
  const cbamAvoidedUsdB = round2(Math.max(0, baselineCbamPenaltyUsdB - cbamPenaltyUsdB));

  // Avoided Climate Damage & Net Social Benefit
  const avoidedClimateDamageUsdB = round2((totalAbatedMt * SCC_REFERENCE_USD) / 1000);
  const netSocialBenefitUsdB = round2(
    avoidedClimateDamageUsdB + cbamAvoidedUsdB - totalAbatementCostUsdB - cbamPenaltyUsdB
  );

  // Sectoral Cap-and-Trade Ledger (5 sectors summing to BAU = 820 Mt)
  const sectorDefs: Array<{
    id: SectorCarbonBalance["sectorId"];
    label: string;
    share: number;
    abateShare: number;
    freeAllocFactor: number;
  }> = [
    { id: "power", label: "Ketenagalistrikan (PLTU & EBT)", share: 0.34, abateShare: 0.42, freeAllocFactor: 0.94 },
    { id: "cement_steel", label: "Semen, Baja & Kimia", share: 0.16, abateShare: 0.11, freeAllocFactor: 1.0 },
    { id: "nickel_smelter", label: "Smelter Nikel & Mineral", share: 0.15, abateShare: 0.08, freeAllocFactor: 0.92 },
    { id: "transport", label: "Transportasi & Logistik", share: 0.17, abateShare: 0.12, freeAllocFactor: 1.04 },
    { id: "afolu_offsets", label: "Kehutanan & Offset Gambut", share: 0.18, abateShare: 0.27, freeAllocFactor: 1.15 },
  ];

  const sectors: SectorCarbonBalance[] = sectorDefs.map((s) => {
    const baselineMt = round1(BAU_EMISSIONS_MT * s.share);
    const allowanceMt = round1(
      baselineMt * (1 - p.etsCapStrictnessPct / 100) * s.freeAllocFactor
    );
    const abatedMt = round1(
      Math.min(baselineMt * 0.9, totalAbatedMt * s.abateShare)
    );
    const netMt = round1(Math.max(10, baselineMt - abatedMt));
    const balanceMt = round1(allowanceMt - netMt);
    const netCashflowUsdB = round2((balanceMt * p.carbonPriceUsdPerT) / 1000);
    const roleLabel: SectorCarbonBalance["roleLabel"] =
      balanceMt > 1.5
        ? "Penjual Kredit"
        : balanceMt < -1.5
        ? "Pembeli Izin"
        : "Seimbang";
    return {
      sectorId: s.id,
      label: s.label,
      baselineMt,
      allowanceMt,
      abatedMt,
      netMt,
      balanceMt,
      netCashflowUsdB,
      roleLabel,
    };
  });

  const tradedVolumeMt = round1(
    sectors.reduce((acc, s) => acc + Math.max(0, s.balanceMt), 0)
  );

  // Multi-Year Transition Trajectory (2025..2025+horizonYears)
  const trajectory: TransitionYearPoint[] = [];
  let cumulativeAbated = 0;
  for (let i = 0; i <= p.horizonYears; i++) {
    const year = 2025 + i;
    const progress = p.horizonYears === 0 ? 1 : i / p.horizonYears;
    // S-curve adoption
    const sCurve = progress * progress * (3 - 2 * progress);
    const bauMt = round1(BAU_EMISSIONS_MT * (1 + 0.018 * i));
    const abatedYear = totalAbatedMt * (0.18 + 0.82 * sCurve);
    cumulativeAbated += abatedYear;
    const yrNet = round1(Math.max(90, bauMt - abatedYear));
    const yrEbt = round1(14 + (ebtSharePct - 14) * sCurve);
    const yrCoal = round1(66 + (coalSharePct - 66) * sCurve);
    const yrPrice = round1(
      p.carbonPriceUsdPerT * (0.65 + 0.65 * progress)
    );
    trajectory.push({
      year,
      bauMt,
      netEmissionsMt: yrNet,
      ebtSharePct: yrEbt,
      coalSharePct: yrCoal,
      cumulativeAbatedMt: round1(cumulativeAbated),
      carbonPricePathUsd: yrPrice,
    });
  }

  // Status Classification
  let status: GreenTransitionStatus;
  if (netFiscalBalanceUsdB <= -2.5 && p.ebtSubsidyPct >= 30 && p.carbonPriceUsdPerT <= 15) {
    status = "Beban Fiskal Subsidi Tinggi";
  } else if (abatementSharePct >= 42 && p.carbonPriceUsdPerT >= 55) {
    status = "Dekomposisi Agresif & Surplus Karbon";
  } else if (abatementSharePct >= 26 && netFiscalBalanceUsdB >= -1.5) {
    status = "Transisi Seimbang & Berkelanjutan";
  } else {
    status = "Transisi Lambat & Risiko CBAM";
  }

  let policySummary: string;
  if (status === "Transisi Seimbang & Berkelanjutan") {
    policySummary =
      "Sinyal harga karbon, penurunan biaya modal (WACC), dan dukungan grid berpadu efektif: banyak wedge kurva MAC aktif secara ekonomis sementara beban fiskal tetap terkendali.";
  } else if (status === "Dekomposisi Agresif & Surplus Karbon") {
    policySummary =
      "Cap ETS ketat dan harga karbon tinggi membuka kelayakan teknologi berat (PLTB lepas pantai, pensiun dini PLTU, hingga CCUS) sekaligus memangkas penalti CBAM ekspor.";
  } else if (status === "Beban Fiskal Subsidi Tinggi") {
    policySummary =
      "Ketergantungan pada subsidi EBT tanpa dukungan harga karbon memadai membebani APBN. Menempatkan harga karbon moderat dan mendaur ulang penerimaannya jauh lebih berkelanjutan.";
  } else {
    policySummary =
      "Harga karbon terlalu rendah atau biaya modal EBT masih tinggi sehingga sebagian besar wedge penurunan emisi belum ekonomis dan sektor ekspor rentan terhadap pajak karbon perbatasan.";
  }

  return {
    status,
    policySummary,
    macCurve,
    sectors,
    trajectory,
    market: {
      bauEmissionsMt: BAU_EMISSIONS_MT,
      etsCapMt,
      totalAbatedMt,
      netEmissionsMt,
      abatementSharePct,
      impliedClearingPriceUsd,
      tradedVolumeMt,
      marketRevenueUsdB,
      subsidyCostUsdB,
      recycledToEbtUsdB,
      householdTransferUsdB,
      netFiscalBalanceUsdB,
      cbamPenaltyUsdB,
      cbamAvoidedUsdB,
      totalAbatementCostUsdB,
      avoidedClimateDamageUsdB,
      netSocialBenefitUsdB,
      ebtSharePct,
      coalSharePct,
      avgAbatementCostUsdPerT,
    },
  };
}

export function buildCarbonPriceSweep(
  baseParams: GreenEnergyCarbonParams
): CarbonPriceSweepPoint[] {
  const prices = [0, 10, 20, 30, 45, 60, 75, 90, 105, 120];
  return prices.map((price) => {
    const sim = runGreenEnergyCarbonSimulation({
      ...baseParams,
      carbonPriceUsdPerT: price,
    });
    return {
      carbonPriceUsdPerT: price,
      totalAbatedMt: sim.market.totalAbatedMt,
      abatementSharePct: sim.market.abatementSharePct,
      ebtSharePct: sim.market.ebtSharePct,
      netFiscalBalanceUsdB: sim.market.netFiscalBalanceUsdB,
    };
  });
}

export function buildEbtSubsidySweep(
  baseParams: GreenEnergyCarbonParams
): EbtSubsidySweepPoint[] {
  const subs = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45];
  return subs.map((sub) => {
    const sim = runGreenEnergyCarbonSimulation({
      ...baseParams,
      ebtSubsidyPct: sub,
    });
    return {
      ebtSubsidyPct: sub,
      ebtSharePct: sim.market.ebtSharePct,
      totalAbatedMt: sim.market.totalAbatedMt,
      subsidyCostUsdB: sim.market.subsidyCostUsdB,
      netFiscalBalanceUsdB: sim.market.netFiscalBalanceUsdB,
    };
  });
}

export function buildWaccTransitionSweep(
  baseParams: GreenEnergyCarbonParams
): WaccTransitionSweepPoint[] {
  const waccs = [4, 5, 6, 7, 8, 9, 10, 11, 12, 14];
  return waccs.map((wacc) => {
    const sim = runGreenEnergyCarbonSimulation({
      ...baseParams,
      costOfCapitalPct: wacc,
    });
    return {
      costOfCapitalPct: wacc,
      ebtSharePct: sim.market.ebtSharePct,
      impliedClearingPriceUsd: sim.market.impliedClearingPriceUsd,
      totalAbatementCostUsdB: sim.market.totalAbatementCostUsdB,
      netSocialBenefitUsdB: sim.market.netSocialBenefitUsdB,
    };
  });
}

export function loadSavedGreenScenarios(): SavedGreenScenario[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_GREEN_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveGreenScenario(
  name: string,
  activeCase: GreenCaseStudy,
  params: GreenEnergyCarbonParams,
  result: GreenEnergyCarbonResult
): SavedGreenScenario[] {
  const existing = loadSavedGreenScenarios();
  const nextItem: SavedGreenScenario = {
    id: `green_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name,
    caseId: activeCase.id,
    caseLabel: activeCase.shortLabel,
    params: { ...params },
    totalAbatedMt: result.market.totalAbatedMt,
    ebtSharePct: result.market.ebtSharePct,
    netFiscalBalanceUsdB: result.market.netFiscalBalanceUsdB,
    impliedClearingPriceUsd: result.market.impliedClearingPriceUsd,
    status: result.status,
    createdAt: new Date().toISOString(),
  };
  const updated = [nextItem, ...existing].slice(0, 6);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_GREEN_KEY, JSON.stringify(updated));
    } catch {
      // ignore storage errors
    }
  }
  return updated;
}

export function deleteGreenScenario(id: string): SavedGreenScenario[] {
  const next = loadSavedGreenScenarios().filter((s) => s.id !== id);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_GREEN_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }
  return next;
}

export function clearGreenScenarios(): SavedGreenScenario[] {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(STORAGE_GREEN_KEY);
    } catch {
      // ignore storage errors
    }
  }
  return [];
}
