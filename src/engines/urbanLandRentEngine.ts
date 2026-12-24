export type AffordabilityLevel =
  | "Terjangkau"
  | "Moderat"
  | "Terbebani"
  | "Krisis Hunian";

export interface UrbanCityProfile {
  id: string;
  city: string;
  shortLabel: string;
  code: string;
  periodLabel: string;
  /** Baseline commercial core rent index */
  commercialCoreRent: number;
  /** Baseline residential core rent index */
  residentialCoreRent: number;
  /** Default policy settings */
  defaultCommuteCost: number;
  defaultTransitEfficiencyPct: number;
  defaultMaxFar: number;
  defaultLvtPct: number;
  defaultRentControlPct: number;
  defaultPublicHousingPct: number;
  defaultAgriFloor: number;
  noteId: string;
}

export interface UrbanPolicyParams {
  /** Base commuting cost + time value per km (2..14 index/km) */
  commuteCostPerKm: number;
  /** Public transit cost reduction via MRT/LRT/TOD (0..55 %) */
  transitEfficiencyPct: number;
  /** Maximum Floor Area Ratio / KLB zoning cap (1.5..10.0 x) */
  maxFarRatio: number;
  /** Henry George Land Value Tax rate on pure land rent (0..85 %) */
  landValueTaxPct: number;
  /** Rent control price ceiling discount vs market (0..35 %) */
  rentControlDiscountPct: number;
  /** Public/social housing share (0..70 %, e.g. HDB/Vienna) */
  publicHousingSharePct: number;
  /** Peri-urban / agricultural opportunity floor R_a (12..40 index) */
  agriculturalFloor: number;
}

export interface UrbanPresetDef {
  id: string;
  label: string;
  description: string;
  params: Partial<UrbanPolicyParams>;
}

export interface UrbanRadiusPoint {
  radiusKm: number;
  label: string;
  commercialRent: number;
  baselineResidentialRent: number;
  policyResidentialRent: number;
  agriculturalFloor: number;
  buildingFarDensity: number;
  totalHouseholdCost: number;
  lvtRevenueAtRadius: number;
}

export interface UrbanSimulationOutcome {
  profileByRadius: UrbanRadiusPoint[];
  urbanFringeKm: number;
  coreRentIndex: number;
  avgRentIndex: number;
  avgRentToIncomePct: number;
  avgCommuteCostIndex: number;
  housingShortagePct: number;
  lvtRevenueIndex: number;
  speculativeVacantPct: number;
  affordabilityLabel: AffordabilityLevel;
  narrativeId: string;
}

export interface FarSensitivityPoint {
  maxFar: number;
  coreRentIndex: number;
  urbanFringeKm: number;
  avgRentToIncomePct: number;
}

export interface LvtSensitivityPoint {
  lvtPct: number;
  lvtRevenueIndex: number;
  speculativeVacantPct: number;
  housingShortagePct: number;
}

export interface UrbanHistoricalCase {
  id: string;
  profileId: string;
  city: string;
  regionLabel: string;
  policyModelLabel: string;
  affordabilityLabel: AffordabilityLevel;
  keyLessonId: string;
  histRentToIncomePct: number;
  histAvgCommuteKm: number;
  histPublicHousingPct: number;
  suggestedParams: UrbanPolicyParams;
}

export interface SavedUrbanScenario {
  id: string;
  name: string;
  createdAt: string;
  profileId: string;
  cityLabel: string;
  coreRentIndex: number;
  urbanFringeKm: number;
  avgRentToIncomePct: number;
  housingShortagePct: number;
  lvtRevenueIndex: number;
  affordabilityLabel: AffordabilityLevel;
  params: UrbanPolicyParams;
}

const STORAGE_URBAN_KEY = "ei_urban_scenarios_v1";
const MAX_SAVED_SCENARIOS = 6;
const MAX_RADIUS_KM = 30;

function round1(n: number): number {
  return Math.round((n + Number.EPSILON) * 10) / 10;
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

export function classifyAffordability(
  rentToIncomePct: number,
  housingShortagePct: number
): AffordabilityLevel {
  if (rentToIncomePct >= 42 || housingShortagePct >= 18) return "Krisis Hunian";
  if (rentToIncomePct >= 33 || housingShortagePct >= 9) return "Terbebani";
  if (rentToIncomePct >= 25) return "Moderat";
  return "Terjangkau";
}

/**
 * Alonso–Muth–Mills monocentric city simulation (r = 0..30 km) capturing
 * commercial vs residential bid-rent curves, FAR/upzoning supply elasticity,
 * MRT/TOD commute cost reductions, Henry George Land Value Tax (zero DWL),
 * and rent control housing shortage trade-offs.
 */
export function runUrbanLandSimulation(
  profile: UrbanCityProfile,
  rawParams: UrbanPolicyParams
): UrbanSimulationOutcome {
  const commuteCost = clamp(rawParams.commuteCostPerKm, 2, 14);
  const transitEff = clamp(rawParams.transitEfficiencyPct, 0, 55) / 100;
  const maxFar = clamp(rawParams.maxFarRatio, 1.5, 10.0);
  const lvtRate = clamp(rawParams.landValueTaxPct, 0, 85) / 100;
  const rentControl = clamp(rawParams.rentControlDiscountPct, 0, 35) / 100;
  const pubHousing = clamp(rawParams.publicHousingSharePct, 0, 70) / 100;
  const agriFloor = clamp(rawParams.agriculturalFloor, 12, 40);

  const effCommute = commuteCost * (1 - transitEff);

  // Gradients: commercial steeper than residential; better transit flattens gradient
  const commAlpha = 0.175;
  const baseResAlpha = 0.045 + (commuteCost / 14) * 0.055;
  const policyResAlpha = 0.036 + (effCommute / 14) * 0.052;

  // Supply factor: higher FAR / upzoning reduces scarcity rent near CBD
  const farFactor = 1.0 / (0.62 + (maxFar / 3.5) * 0.38);
  // Public housing lowers average blended residential rent burden
  const publicFactor = 1.0 - pubHousing * 0.34;
  // Uncontrolled clearing core rent before rent ceiling
  const clearingCoreRent = profile.residentialCoreRent * farFactor * publicFactor;

  // Exact urban fringe r* where uncontrolled policy rent hits agricultural floor R_a
  const rawFringe =
    clearingCoreRent > agriFloor
      ? Math.log(clearingCoreRent / agriFloor) / policyResAlpha
      : 1;
  const urbanFringeKm = round1(clamp(rawFringe, 2, MAX_RADIUS_KM));

  const profileByRadius: UrbanRadiusPoint[] = [];
  let sumPolicyRent = 0;
  let sumCommuteCost = 0;
  let sumLvtRev = 0;

  for (let r = 0; r <= MAX_RADIUS_KM; r++) {
    const commRent = profile.commercialCoreRent * Math.exp(-commAlpha * r);
    const baseResRent = profile.residentialCoreRent * Math.exp(-baseResAlpha * r);
    const clearingRent = clearingCoreRent * Math.exp(-policyResAlpha * r);

    // Rent control caps rent below market clearing; LVT is non-distortionary (0% shortage)
    const controlledRent = clearingRent * (1 - rentControl);
    const finalResRent = Math.max(agriFloor * 0.85, controlledRent);

    // Building density (FAR) tapers off with distance from CBD and respects zoning cap
    const rawDensity = maxFar * Math.exp(-0.085 * r) * (1 + lvtRate * 0.18);
    const farDensity = clamp(rawDensity, 0.3, maxFar * 1.15);

    // Commute burden scales with radius & effective per-km transit cost
    const commuteAtR = r * effCommute * 0.65;
    const totalCost = finalResRent + commuteAtR;

    // Pure land value tax base is land rent above agricultural opportunity floor
    const pureLandRent = Math.max(0, clearingRent - agriFloor);
    const lvtRev = lvtRate * pureLandRent;

    if (r <= Math.ceil(urbanFringeKm)) {
      sumPolicyRent += finalResRent;
      sumCommuteCost += commuteAtR;
    }
    sumLvtRev += lvtRev;

    profileByRadius.push({
      radiusKm: r,
      label: `${r} km`,
      commercialRent: round1(commRent),
      baselineResidentialRent: round1(baseResRent),
      policyResidentialRent: round1(finalResRent),
      agriculturalFloor: round1(agriFloor),
      buildingFarDensity: round2(farDensity),
      totalHouseholdCost: round1(totalCost),
      lvtRevenueAtRadius: round2(lvtRev),
    });
  }

  const urbanCount = Math.max(1, Math.ceil(urbanFringeKm) + 1);
  const avgRentIndex = round1(sumPolicyRent / urbanCount);
  const avgCommuteCostIndex = round1(sumCommuteCost / urbanCount);
  const coreRentIndex = profileByRadius[0].policyResidentialRent;

  // Stylized rent-to-income % (scaled so core/avg around 75 -> ~32% income)
  const avgRentToIncomePct = round1(
    clamp((avgRentIndex * 0.42 + avgCommuteCostIndex * 0.16), 12, 68)
  );

  // Housing shortage arises strictly from binding rent control (dampened slightly by public housing)
  const housingShortagePct = round1(
    clamp(rentControl * 78 * (1 - pubHousing * 0.35), 0, 34)
  );

  // Land Value Tax cuts speculative land banking sharply without creating supply shortage
  const speculativeVacantPct = round1(
    clamp(14.5 * (1 - lvtRate * 0.82) * (1 - (maxFar - 1.5) * 0.03), 1.5, 16)
  );

  const lvtRevenueIndex = round1(sumLvtRev / 10);
  const affordabilityLabel = classifyAffordability(
    avgRentToIncomePct,
    housingShortagePct
  );

  const narrativeId = `Pada profil ${profile.shortLabel} (KLB ${maxFar.toFixed(
    1
  )}×, LVT ${Math.round(lvtRate * 100)}%, transit −${Math.round(
    transitEff * 100
  )}%), sewa inti berada di indeks ${coreRentIndex.toFixed(
    1
  )} dengan batas perluasan kota (sprawl) di ${urbanFringeKm.toFixed(
    1
  )} km. Rasio beban sewa+komuter setara ${avgRentToIncomePct.toFixed(
    1
  )}% pendapatan, penerimaan Pajak Nilai Tanah ${lvtRevenueIndex.toFixed(
    1
  )} indeks, dan defisit pasokan kontrol sewa ${housingShortagePct.toFixed(
    1
  )}% (status: ${affordabilityLabel}).`;

  return {
    profileByRadius,
    urbanFringeKm,
    coreRentIndex,
    avgRentIndex,
    avgRentToIncomePct,
    avgCommuteCostIndex,
    housingShortagePct,
    lvtRevenueIndex,
    speculativeVacantPct,
    affordabilityLabel,
    narrativeId,
  };
}

export function buildFarSensitivitySweep(
  profile: UrbanCityProfile,
  baseParams: UrbanPolicyParams
): FarSensitivityPoint[] {
  const fars = [1.5, 2.5, 3.5, 4.5, 5.5, 6.5, 7.5, 8.5, 10.0];
  return fars.map((far) => {
    const out = runUrbanLandSimulation(profile, {
      ...baseParams,
      maxFarRatio: far,
    });
    return {
      maxFar: far,
      coreRentIndex: out.coreRentIndex,
      urbanFringeKm: out.urbanFringeKm,
      avgRentToIncomePct: out.avgRentToIncomePct,
    };
  });
}

export function buildLvtSensitivitySweep(
  profile: UrbanCityProfile,
  baseParams: UrbanPolicyParams
): LvtSensitivityPoint[] {
  const rates = [0, 10, 20, 30, 40, 50, 60, 75, 85];
  return rates.map((rate) => {
    const out = runUrbanLandSimulation(profile, {
      ...baseParams,
      landValueTaxPct: rate,
    });
    return {
      lvtPct: rate,
      lvtRevenueIndex: out.lvtRevenueIndex,
      speculativeVacantPct: out.speculativeVacantPct,
      housingShortagePct: out.housingShortagePct,
    };
  });
}

export const URBAN_CITY_PROFILES: UrbanCityProfile[] = [
  {
    id: "jkt_jabodetabek",
    city: "Jakarta / Jabodetabek",
    shortLabel: "Jakarta",
    code: "JKT",
    periodLabel: "2024 · Sprawl & Transit TOD",
    commercialCoreRent: 168,
    residentialCoreRent: 118,
    defaultCommuteCost: 10.5,
    defaultTransitEfficiencyPct: 18,
    defaultMaxFar: 3.5,
    defaultLvtPct: 10,
    defaultRentControlPct: 0,
    defaultPublicHousingPct: 6,
    defaultAgriFloor: 24,
    noteId: "Biaya komuter tinggi dan zonasi KLB terbatas di koridor inti mendorong urban sprawl ke Bodetabek; perluasan MRT/LRT dan upzoning TOD berpotensi menekan beban hunian.",
  },
  {
    id: "tokyo_flex",
    city: "Tokyo (Zonasi Fleksibel & Rel Terpadu)",
    shortLabel: "Tokyo",
    code: "TYO",
    periodLabel: "Acuan Global · Upzoning",
    commercialCoreRent: 175,
    residentialCoreRent: 108,
    defaultCommuteCost: 8.0,
    defaultTransitEfficiencyPct: 48,
    defaultMaxFar: 7.5,
    defaultLvtPct: 20,
    defaultRentControlPct: 0,
    defaultPublicHousingPct: 8,
    defaultAgriFloor: 26,
    noteId: "Kewenangan zonasi nasional yang inklusif memungkinkan pasokan apartemen tinggi tumbuh mengikuti permintaan sehingga sewa tetap relatif stabil meski populasi besar.",
  },
  {
    id: "singapore_hdb",
    city: "Singapura (HDB & Kendali Tanah)",
    shortLabel: "Singapura",
    code: "SGP",
    periodLabel: "Acuan Global · Hunian Publik",
    commercialCoreRent: 192,
    residentialCoreRent: 128,
    defaultCommuteCost: 7.0,
    defaultTransitEfficiencyPct: 45,
    defaultMaxFar: 8.0,
    defaultLvtPct: 55,
    defaultRentControlPct: 0,
    defaultPublicHousingPct: 65,
    defaultAgriFloor: 32,
    noteId: "Mayoritas warga tinggal di hunian publik HDB yang didanai manajemen nilai tanah negara dan terintegrasi langsung dengan jaringan MRT.",
  },
  {
    id: "san_francisco",
    city: "San Francisco (Zonasi Ketat)",
    shortLabel: "San Fran.",
    code: "SFO",
    periodLabel: "Studi Kasus · Kelangkaan KLB",
    commercialCoreRent: 210,
    residentialCoreRent: 158,
    defaultCommuteCost: 11.0,
    defaultTransitEfficiencyPct: 16,
    defaultMaxFar: 2.0,
    defaultLvtPct: 12,
    defaultRentControlPct: 18,
    defaultPublicHousingPct: 5,
    defaultAgriFloor: 28,
    noteId: "Pembatasan ketinggian bangunan (NIMBY) dipadukan dengan kontrol sewa menciptakan jurang besar antara sewa pasar dan harga hunian penghuni lama.",
  },
  {
    id: "vienna_social",
    city: "Wina (Model Hunian Sosial)",
    shortLabel: "Wina",
    code: "VIE",
    periodLabel: "Acuan Eropa · Terjangkau",
    commercialCoreRent: 145,
    residentialCoreRent: 96,
    defaultCommuteCost: 6.5,
    defaultTransitEfficiencyPct: 46,
    defaultMaxFar: 5.0,
    defaultLvtPct: 28,
    defaultRentControlPct: 6,
    defaultPublicHousingPct: 58,
    defaultAgriFloor: 24,
    noteId: "Lebih dari separuh warga mengakses perumahan sosial dan koperasi berkualitas sehingga harga sewa swasta tetap terkendali secara kompetitif.",
  },
  {
    id: "sao_paulo",
    city: "São Paulo (Ekspansi Pinggiran)",
    shortLabel: "São Paulo",
    code: "SAO",
    periodLabel: "Benchmark Negara Berkembang",
    commercialCoreRent: 152,
    residentialCoreRent: 114,
    defaultCommuteCost: 12.0,
    defaultTransitEfficiencyPct: 14,
    defaultMaxFar: 3.0,
    defaultLvtPct: 15,
    defaultRentControlPct: 0,
    defaultPublicHousingPct: 7,
    defaultAgriFloor: 20,
    noteId: "Kesenjangan akses transit menyebabkan pekerja berpendapatan rendah menanggung waktu tempuh sangat panjang di pinggiran kota.",
  },
];

export const DEFAULT_URBAN_PARAMS: UrbanPolicyParams = {
  commuteCostPerKm: 10.5,
  transitEfficiencyPct: 18,
  maxFarRatio: 3.5,
  landValueTaxPct: 10,
  rentControlDiscountPct: 0,
  publicHousingSharePct: 6,
  agriculturalFloor: 24,
};

export const URBAN_PRESETS: UrbanPresetDef[] = [
  {
    id: "sprawl_jkt",
    label: "Sprawl Jabodetabek",
    description: "KLB rendah, komuter mahal, dan pajak tanah minim.",
    params: {
      commuteCostPerKm: 11.5,
      transitEfficiencyPct: 14,
      maxFarRatio: 2.5,
      landValueTaxPct: 8,
      rentControlDiscountPct: 0,
      publicHousingSharePct: 5,
    },
  },
  {
    id: "tod_tokyo",
    label: "TOD & Upzoning",
    description: "Pelonggaran KLB di sekitar transit massal efisien.",
    params: {
      transitEfficiencyPct: 48,
      maxFarRatio: 8.0,
      rentControlDiscountPct: 0,
      landValueTaxPct: 25,
    },
  },
  {
    id: "georgist_lvt",
    label: "Pajak Tanah LVT",
    description: "Penerimaan daerah tinggi tanpa defisit pasokan hunian.",
    params: {
      landValueTaxPct: 70,
      maxFarRatio: 6.5,
      transitEfficiencyPct: 38,
      rentControlDiscountPct: 0,
    },
  },
  {
    id: "strict_rent_cap",
    label: "Kontrol Sewa Ketat",
    description: "Menurunkan sewa namun memicu kelangkaan unit hunian baru.",
    params: {
      rentControlDiscountPct: 30,
      maxFarRatio: 2.5,
      landValueTaxPct: 10,
    },
  },
];

export const URBAN_HISTORICAL_CASES: UrbanHistoricalCase[] = [
  {
    id: "uc_jkt",
    profileId: "jkt_jabodetabek",
    city: "Jakarta / Jabodetabek",
    regionLabel: "Indonesia",
    policyModelLabel: "Sprawl & Awal TOD",
    affordabilityLabel: "Terbebani",
    keyLessonId: "Perluasan jaringan MRT/LRT perlu disertai peningkatan KLB di sekitar stasiun dan pemangkasan penimbunan lahan agar pekerja tidak terus terdorong ke pinggiran.",
    histRentToIncomePct: 34.0,
    histAvgCommuteKm: 24.5,
    histPublicHousingPct: 6,
    suggestedParams: {
      commuteCostPerKm: 10.5,
      transitEfficiencyPct: 18,
      maxFarRatio: 3.5,
      landValueTaxPct: 10,
      rentControlDiscountPct: 0,
      publicHousingSharePct: 6,
      agriculturalFloor: 24,
    },
  },
  {
    id: "uc_tyo",
    profileId: "tokyo_flex",
    city: "Tokyo",
    regionLabel: "Jepang",
    policyModelLabel: "Upzoning & Rel Terpadu",
    affordabilityLabel: "Moderat",
    keyLessonId: "Pasokan vertikal yang lincah menahan lonjakan sewa meski wilayah metropolitannya merupakan yang terpadat di dunia.",
    histRentToIncomePct: 26.5,
    histAvgCommuteKm: 16.0,
    histPublicHousingPct: 8,
    suggestedParams: {
      commuteCostPerKm: 8.0,
      transitEfficiencyPct: 48,
      maxFarRatio: 7.5,
      landValueTaxPct: 20,
      rentControlDiscountPct: 0,
      publicHousingSharePct: 8,
      agriculturalFloor: 26,
    },
  },
  {
    id: "uc_sgp",
    profileId: "singapore_hdb",
    city: "Singapura",
    regionLabel: "ASEAN",
    policyModelLabel: "HDB & Land Value Capture",
    affordabilityLabel: "Terjangkau",
    keyLessonId: "Menangkap kembali kenaikan nilai tanah akibat infrastruktur publik mendanai perumahan terjangkau sekaligus menekan spekulasi lahan.",
    histRentToIncomePct: 21.0,
    histAvgCommuteKm: 12.2,
    histPublicHousingPct: 65,
    suggestedParams: {
      commuteCostPerKm: 7.0,
      transitEfficiencyPct: 45,
      maxFarRatio: 8.0,
      landValueTaxPct: 55,
      rentControlDiscountPct: 0,
      publicHousingSharePct: 65,
      agriculturalFloor: 32,
    },
  },
  {
    id: "uc_sfo",
    profileId: "san_francisco",
    city: "San Francisco",
    regionLabel: "AS",
    policyModelLabel: "Zonasi Ketat + Kontrol Sewa",
    affordabilityLabel: "Krisis Hunian",
    keyLessonId: "Membatasi tinggi bangunan sambil menahan kenaikan sewa secara administratif menciptakan kelangkaan ekstrem bagi pendatang baru.",
    histRentToIncomePct: 46.5,
    histAvgCommuteKm: 19.8,
    histPublicHousingPct: 5,
    suggestedParams: {
      commuteCostPerKm: 11.0,
      transitEfficiencyPct: 16,
      maxFarRatio: 2.0,
      landValueTaxPct: 12,
      rentControlDiscountPct: 18,
      publicHousingSharePct: 5,
      agriculturalFloor: 28,
    },
  },
  {
    id: "uc_vie",
    profileId: "vienna_social",
    city: "Wina",
    regionLabel: "Austria",
    policyModelLabel: "Hunian Sosial Terpadu",
    affordabilityLabel: "Terjangkau",
    keyLessonId: "Investasi perumahan sosial lintas dekade menjadi penyeimbang alami pasar sewa swasta tanpa memicu daftar tunggu ekstrem.",
    histRentToIncomePct: 20.5,
    histAvgCommuteKm: 10.8,
    histPublicHousingPct: 58,
    suggestedParams: {
      commuteCostPerKm: 6.5,
      transitEfficiencyPct: 46,
      maxFarRatio: 5.0,
      landValueTaxPct: 28,
      rentControlDiscountPct: 6,
      publicHousingSharePct: 58,
      agriculturalFloor: 24,
    },
  },
  {
    id: "uc_sao",
    profileId: "sao_paulo",
    city: "São Paulo",
    regionLabel: "Brasil",
    policyModelLabel: "Sprawl & Ketimpangan Akses",
    affordabilityLabel: "Terbebani",
    keyLessonId: "Minimnya investasi rel di wilayah pinggiran memaksa kelompok berpendapatan rendah membayar pajak waktu komuter yang sangat mahal.",
    histRentToIncomePct: 37.5,
    histAvgCommuteKm: 27.0,
    histPublicHousingPct: 7,
    suggestedParams: {
      commuteCostPerKm: 12.0,
      transitEfficiencyPct: 14,
      maxFarRatio: 3.0,
      landValueTaxPct: 15,
      rentControlDiscountPct: 0,
      publicHousingSharePct: 7,
      agriculturalFloor: 20,
    },
  },
];

export function loadSavedUrbanScenarios(): SavedUrbanScenario[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_URBAN_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.slice(0, MAX_SAVED_SCENARIOS) : [];
  } catch {
    return [];
  }
}

export function saveUrbanScenario(
  name: string,
  profile: UrbanCityProfile,
  params: UrbanPolicyParams,
  outcome: UrbanSimulationOutcome
): SavedUrbanScenario[] {
  const existing = loadSavedUrbanScenarios();
  const cleanName =
    name.trim() || `${profile.shortLabel} · KLB ${params.maxFarRatio.toFixed(1)}×`;
  const entry: SavedUrbanScenario = {
    id: `ur_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: cleanName.slice(0, 48),
    createdAt: new Date().toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }),
    profileId: profile.id,
    cityLabel: profile.shortLabel,
    coreRentIndex: outcome.coreRentIndex,
    urbanFringeKm: outcome.urbanFringeKm,
    avgRentToIncomePct: outcome.avgRentToIncomePct,
    housingShortagePct: outcome.housingShortagePct,
    lvtRevenueIndex: outcome.lvtRevenueIndex,
    affordabilityLabel: outcome.affordabilityLabel,
    params: { ...params },
  };
  const next = [entry, ...existing].slice(0, MAX_SAVED_SCENARIOS);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_URBAN_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }
  return next;
}

export function deleteUrbanScenario(id: string): SavedUrbanScenario[] {
  const next = loadSavedUrbanScenarios().filter((s) => s.id !== id);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_URBAN_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }
  return next;
}

export function clearUrbanScenarios(): SavedUrbanScenario[] {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(STORAGE_URBAN_KEY);
    } catch {
      // ignore
    }
  }
  return [];
}
