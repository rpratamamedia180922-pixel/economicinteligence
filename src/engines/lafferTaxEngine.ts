export interface LafferTaxParams {
  effectiveTaxRatePct: number; // 5 - 85 % (tarif pajak efektif rata-rata)
  initialInformalSharePct: number; // 10 - 65 % (pangsa awal sektor informal)
  informalMigrationElasticity: number; // 0.2 - 1.8 (kepekaan migrasi ke informal)
  taxEnforcementIndexPct: number; // 10 - 95 % (indeks penegakan & digitalisasi pajak)
  indirectTaxSharePct: number; // 20 - 80 % (porsi PPN/cukai terhadap total pajak)
  productiveSpendingEffPct: number; // 10 - 90 % (efisiensi belanja publik balik ke PDB)
}

export type LafferZoneStatus =
  | "Zona Normal"
  | "Dekat Puncak Optimal"
  | "Zona Prohibitive";

export interface LafferCurvePoint {
  taxRatePct: number;
  revenuePctGdp: number;
  strongEnforcementRevenuePctGdp: number;
  weakEnforcementRevenuePctGdp: number;
  formalBaseSharePct: number;
  informalSharePct: number;
  deadweightLossPct: number;
}

export interface LafferProjectionYear {
  yearLabel: string;
  yearIndex: number;
  baselineTaxRatioPct: number;
  reformTaxRatioPct: number;
  baselineInformalPct: number;
  reformInformalPct: number;
}

export interface LafferSensitivityPoint {
  paramValuePct: number;
  taxRatioPct: number;
  optimalTaxRatePct: number;
  maxTaxRevenuePct: number;
  informalShadowSharePct: number;
}

export interface LafferPreset {
  id: string;
  label: string;
  description: string;
  params: LafferTaxParams;
}

export interface LafferCaseStudy {
  id: string;
  shortLabel: string;
  episode: string;
  categoryTag: "Indonesia (APBN)" | "Ilustrasi Teori Klasik";
  period: string;
  contextSummary: string;
  fiscalLesson: string;
  params: LafferTaxParams;
}

export interface SavedLafferScenario {
  id: string;
  name: string;
  caseId: string;
  caseLabel: string;
  params: LafferTaxParams;
  taxRatioPct: number;
  optimalTaxRatePct: number;
  informalShadowSharePct: number;
  lafferZone: LafferZoneStatus;
  createdAt: string;
}

export interface LafferSimulationResult {
  params: LafferTaxParams;
  taxRatioPct: number;
  estimatedApbnRevenueT: number; // Estimasi terhadap PDB acuan Rp 22.140 T
  optimalTaxRatePct: number;
  maxTaxRevenuePct: number;
  revenueGapToPeakPct: number;
  lafferZone: LafferZoneStatus;
  formalBaseSharePct: number;
  informalShadowSharePct: number;
  evasionLeakagePct: number; // Potensi pajak hilang ke ekonomi bayangan (% PDB)
  deadweightLossPct: number; // Kehilangan efisiensi Harberger (% PDB potensial)
  realOutputIndex: number; // Indeks output riil relatif thd baseline tanpa distorsi (100)
  marginalRevenueSlope: number; // ΔTaxRatio / Δ1%-poin tarif di titik aktif
  curve: LafferCurvePoint[];
  fiveYearProjection: LafferProjectionYear[];
  diagnosisText: string;
  reformStrategyText: string;
}

const STORAGE_LAFFER_KEY = "ei_laffer_tax_scenarios_v1";
const REFERENCE_NOMINAL_GDP_T = 22140; // PDB nominal acuan Indonesia (Rp Triliun)

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function round1(v: number): number {
  const r = Math.round(v * 10) / 10;
  return r === 0 ? 0 : r;
}

function round2(v: number): number {
  const r = Math.round(v * 100) / 100;
  return r === 0 ? 0 : r;
}

export const DEFAULT_LAFFER_PARAMS: LafferTaxParams = {
  effectiveTaxRatePct: 22,
  initialInformalSharePct: 42,
  informalMigrationElasticity: 0.85,
  taxEnforcementIndexPct: 62,
  indirectTaxSharePct: 52,
  productiveSpendingEffPct: 55,
};

export const LAFFER_PRESETS: LafferPreset[] = [
  {
    id: "apbn_baseline_2025",
    label: "APBN Acuan & Coretax (22%)",
    description:
      "Tarif efektif 22%, sektor informal 42%, dan digitalisasi administrasi pajak moderat-kuat.",
    params: { ...DEFAULT_LAFFER_PARAMS },
  },
  {
    id: "coretax_mature_reform",
    label: "Reformasi Coretax Matang (90% Penegakan)",
    description:
      "Tanpa menaikkan tarif, penguatan kepatuhan digital menekan kebocoran informal dan mendongkrak rasio pajak.",
    params: {
      effectiveTaxRatePct: 22,
      initialInformalSharePct: 32,
      informalMigrationElasticity: 0.65,
      taxEnforcementIndexPct: 90,
      indirectTaxSharePct: 50,
      productiveSpendingEffPct: 68,
    },
  },
  {
    id: "vat_heavy_mix",
    label: "Bauran Pajak Konsumsi / PPN Tinggi",
    description:
      "Porsi pajak tidak langsung 74% mempersulit penghindaran penuh oleh rantai pasok informal.",
    params: {
      effectiveTaxRatePct: 24,
      initialInformalSharePct: 44,
      informalMigrationElasticity: 0.8,
      taxEnforcementIndexPct: 60,
      indirectTaxSharePct: 74,
      productiveSpendingEffPct: 52,
    },
  },
  {
    id: "overtaxed_prohibitive",
    label: "Rezim Over-Taxed (Tarif 64%)",
    description:
      "Tarif melampaui puncak Kurva Laffer sehingga pelarian ke sektor informal dan DWL menggerus penerimaan.",
    params: {
      effectiveTaxRatePct: 64,
      initialInformalSharePct: 38,
      informalMigrationElasticity: 1.25,
      taxEnforcementIndexPct: 50,
      indirectTaxSharePct: 35,
      productiveSpendingEffPct: 40,
    },
  },
  {
    id: "shadow_trap_high_informal",
    label: "Perangkap Ekonomi Bayangan (60% Informal)",
    description:
      "Basis formal sangat sempit dan penegakan lemah membuat kenaikan tarif cepat kontra-produktif.",
    params: {
      effectiveTaxRatePct: 28,
      initialInformalSharePct: 60,
      informalMigrationElasticity: 1.45,
      taxEnforcementIndexPct: 24,
      indirectTaxSharePct: 40,
      productiveSpendingEffPct: 35,
    },
  },
];

export const LAFFER_CASE_STUDIES: LafferCaseStudy[] = [
  {
    id: "id_coretax_2025",
    shortLabel: "Coretax & Rasio Pajak RI (2025–26)",
    episode: "Indonesia (APBN) — Modernisasi Coretax & Perluasan Basis Formal",
    categoryTag: "Indonesia (APBN)",
    period: "2025–2026",
    contextSummary:
      "Rasio pajak Indonesia berkisar 10%–10,5% PDB karena besarnya sektor informal dan celah kepatuhan, bukan semata karena tarif hukum terlalu rendah.",
    fiscalLesson:
      "Mengerek indeks penegakan digital (Coretax) memindahkan kurva Laffer ke atas secara menyeluruh sehingga penerimaan naik tanpa membebani tarif wajib pajak patuh.",
    params: { ...DEFAULT_LAFFER_PARAMS },
  },
  {
    id: "id_vat_hike",
    shortLabel: "Penyesuaian PPN 11%–12% (2022–25)",
    episode: "Indonesia (APBN) — Bauran PPN Lebih Tinggi di Tengah Informalitas",
    categoryTag: "Indonesia (APBN)",
    period: "2022–2025",
    contextSummary:
      "Pajak pertambahan nilai (PPN) memiliki jaring transaksi berlapis di level distributor formal sehingga lebih tahan terhadap kebocoran sektor informal dibanding PPh.",
    fiscalLesson:
      "Meski menaikkan basis pajak jangka pendek, kenaikan tarif efektif di atas daya beli tanpa perluasan kepatuhan tetap memicu pergeseran konsumsi ke jalur informal.",
    params: {
      effectiveTaxRatePct: 25,
      initialInformalSharePct: 43,
      informalMigrationElasticity: 0.9,
      taxEnforcementIndexPct: 58,
      indirectTaxSharePct: 68,
      productiveSpendingEffPct: 54,
    },
  },
  {
    id: "id_tax_amnesty",
    shortLabel: "Era Tax Amnesty & Kepatuhan Awal (2016)",
    episode: "Indonesia (APBN) — Kepatuhan Awal Rendah & Repatriasi Aset",
    categoryTag: "Indonesia (APBN)",
    period: "2016–2017",
    contextSummary:
      "Sebelum pertukaran data perbankan otomatis (AEoI) dan NIK-NPWP berjalan penuh, penegakan administrasi masih lemah dengan ekonomi bayangan yang lebar.",
    fiscalLesson:
      "Tanpa penegakan berkelanjutan pasca-amnesti, rasio pajak struktural sulit bertahan tinggi dan puncak Laffer berada di tarif yang lebih rendah.",
    params: {
      effectiveTaxRatePct: 21,
      initialInformalSharePct: 50,
      informalMigrationElasticity: 1.05,
      taxEnforcementIndexPct: 36,
      indirectTaxSharePct: 50,
      productiveSpendingEffPct: 50,
    },
  },
  {
    id: "reagan_1981",
    shortLabel: "Pemangkasan Pajak Reagan (1981)",
    episode: "Teori Klasik — Sisi Prohibitive Kurva Laffer (AS 1981)",
    categoryTag: "Ilustrasi Teori Klasik",
    period: "1981–1986",
    contextSummary:
      "Tarif pajak marjinal atas yang sangat tinggi (70%) mendorong penghindaran pajak legal (tax shelters) dan melemahkan insentif investasi serta kerja.",
    fiscalLesson:
      "Ketika tarif melampaui puncak τ*, pemangkasan tarif justru dapat memperluas basis pajak formal dan meminimalkan deadweight loss.",
    params: {
      effectiveTaxRatePct: 66,
      initialInformalSharePct: 22,
      informalMigrationElasticity: 1.15,
      taxEnforcementIndexPct: 65,
      indirectTaxSharePct: 25,
      productiveSpendingEffPct: 48,
    },
  },
  {
    id: "nordic_equilibrium",
    shortLabel: "Keseimbangan Pajak Tinggi Nordik",
    episode: "Teori Klasik — Kepatuhan Digital & Belanja Produktif Tinggi",
    categoryTag: "Ilustrasi Teori Klasik",
    period: "Kontemporer",
    contextSummary:
      "Negara Nordik mampu memungut rasio pajak >35% PDB berkat sektor informal yang kecil, pencatatan digital menyeluruh, dan imbal balik layanan publik bermutu.",
    fiscalLesson:
      "Efisiensi belanja publik dan penegakan administrasi tinggi menggeser puncak optimal τ* jauh ke kanan, memperlebar zona normal kebijakan fiskal.",
    params: {
      effectiveTaxRatePct: 46,
      initialInformalSharePct: 12,
      informalMigrationElasticity: 0.35,
      taxEnforcementIndexPct: 92,
      indirectTaxSharePct: 44,
      productiveSpendingEffPct: 86,
    },
  },
  {
    id: "shadow_trap_dev",
    shortLabel: "Perangkap Ekonomi Bayangan (Shadow Trap)",
    episode: "Teori Klasik Pembangunan — Erosi Basis Pajak Negara Berkembang",
    categoryTag: "Ilustrasi Teori Klasik",
    period: "Lintas Negara",
    contextSummary:
      "Ketika >55% pelaku usaha beroperasi informal dan pengawasan lemah, menaikkan tarif hanya membebani segelintir perusahaan formal yang mudah diawasi.",
    fiscalLesson:
      "Puncak τ* menyempit drastis (~28–33%); prioritas kebijakan harus berupa formalisasi UMKM dan digitalisasi faktur daripada kenaikan tarif.",
    params: {
      effectiveTaxRatePct: 36,
      initialInformalSharePct: 58,
      informalMigrationElasticity: 1.5,
      taxEnforcementIndexPct: 22,
      indirectTaxSharePct: 38,
      productiveSpendingEffPct: 32,
    },
  },
];

interface PointMetrics {
  revenuePctGdp: number;
  formalBaseSharePct: number;
  informalSharePct: number;
  evasionLeakagePct: number;
  deadweightLossPct: number;
  realOutputIndex: number;
}

function evaluateLafferPoint(
  taxRatePct: number,
  p: LafferTaxParams,
  enforcementOverridePct?: number
): PointMetrics {
  const tau = clamp(taxRatePct, 0, 90) / 100;
  if (tau <= 0) {
    const baseFormal = 100 - p.initialInformalSharePct;
    return {
      revenuePctGdp: 0,
      formalBaseSharePct: round1(baseFormal),
      informalSharePct: round1(p.initialInformalSharePct),
      evasionLeakagePct: 0,
      deadweightLossPct: 0,
      realOutputIndex: 100,
    };
  }

  const e0 = p.initialInformalSharePct / 100;
  const m = p.informalMigrationElasticity;
  const enf = (enforcementOverridePct ?? p.taxEnforcementIndexPct) / 100;
  const indShare = p.indirectTaxSharePct / 100;
  const prodEff = p.productiveSpendingEffPct / 100;

  // Indirect taxes (PPN) cascade through formal upstream suppliers, reducing total evasion
  const vatAnchor = 1 - 0.35 * indShare;
  const enforcementResistance = 1.28 - 0.82 * enf;
  const migrationDrag =
    m * enforcementResistance * vatAnchor * Math.pow(tau, 1.38);

  const formalRaw =
    (1 - e0) * Math.exp(-migrationDrag) +
    0.18 * indShare * e0 * (0.35 + 0.65 * enf);
  const formalShare = clamp(formalRaw, 0.06, 0.94);

  // Supply-side labor/capital distortion moderated by productive spending & enforcement fairness
  const distortionExponent =
    (1.16 - 0.38 * prodEff) * (1.14 - 0.28 * enf);
  const supplyFactor = Math.max(
    0.04,
    Math.pow(Math.max(0, 1 - tau / 0.95), distortionExponent)
  );
  const infraFeedback =
    1 +
    0.22 *
      prodEff *
      Math.sin(Math.min(1, tau / 0.55) * Math.PI * 0.5) *
      Math.max(0, 1 - tau);

  const realGdpScale = supplyFactor * infraFeedback;
  const revenuePctGdp = round2(tau * formalShare * realGdpScale * 100);
  const evasionLeakagePct = round2(
    tau * (1 - formalShare) * realGdpScale * 100
  );
  // Classic Harberger deadweight loss scales convexly with tax wedge & migration distortion
  const dwlPct = round2(
    Math.max(0, (1 - supplyFactor) * (14 + 6 * (1 - prodEff)) * Math.pow(tau, 0.85))
  );

  return {
    revenuePctGdp,
    formalBaseSharePct: round1(formalShare * 100),
    informalSharePct: round1((1 - formalShare) * 100),
    evasionLeakagePct,
    deadweightLossPct: dwlPct,
    realOutputIndex: round1(realGdpScale * 100),
  };
}

export function runLafferSimulation(
  input: LafferTaxParams
): LafferSimulationResult {
  const p: LafferTaxParams = {
    effectiveTaxRatePct: clamp(input.effectiveTaxRatePct, 5, 85),
    initialInformalSharePct: clamp(input.initialInformalSharePct, 10, 65),
    informalMigrationElasticity: clamp(
      input.informalMigrationElasticity,
      0.2,
      1.8
    ),
    taxEnforcementIndexPct: clamp(input.taxEnforcementIndexPct, 10, 95),
    indirectTaxSharePct: clamp(input.indirectTaxSharePct, 20, 80),
    productiveSpendingEffPct: clamp(input.productiveSpendingEffPct, 10, 90),
  };

  // Scan 0..90 at 1% resolution to locate exact optimal rate τ* and max revenue
  let optimalTaxRatePct = 0;
  let maxTaxRevenuePct = 0;
  for (let rate = 0; rate <= 90; rate += 1) {
    const pt = evaluateLafferPoint(rate, p);
    if (pt.revenuePctGdp > maxTaxRevenuePct) {
      maxTaxRevenuePct = pt.revenuePctGdp;
      optimalTaxRatePct = rate;
    }
  }

  // Generate chart curve every 2.5% (0, 2.5, 5, ... 90)
  const curve: LafferCurvePoint[] = [];
  for (let rate = 0; rate <= 90; rate += 2.5) {
    const activePt = evaluateLafferPoint(rate, p);
    const strongPt = evaluateLafferPoint(rate, p, 90);
    const weakPt = evaluateLafferPoint(rate, p, 20);
    curve.push({
      taxRatePct: rate,
      revenuePctGdp: activePt.revenuePctGdp,
      strongEnforcementRevenuePctGdp: strongPt.revenuePctGdp,
      weakEnforcementRevenuePctGdp: weakPt.revenuePctGdp,
      formalBaseSharePct: activePt.formalBaseSharePct,
      informalSharePct: activePt.informalSharePct,
      deadweightLossPct: activePt.deadweightLossPct,
    });
  }

  const activeMetrics = evaluateLafferPoint(p.effectiveTaxRatePct, p);
  const plusOne = evaluateLafferPoint(
    Math.min(90, p.effectiveTaxRatePct + 1),
    p
  );
  const marginalRevenueSlope = round2(
    plusOne.revenuePctGdp - activeMetrics.revenuePctGdp
  );

  let lafferZone: LafferZoneStatus = "Zona Normal";
  if (p.effectiveTaxRatePct > optimalTaxRatePct + 2) {
    lafferZone = "Zona Prohibitive";
  } else if (Math.abs(p.effectiveTaxRatePct - optimalTaxRatePct) <= 2) {
    lafferZone = "Dekat Puncak Optimal";
  }

  const revenueGapToPeakPct = round2(
    Math.max(0, maxTaxRevenuePct - activeMetrics.revenuePctGdp)
  );
  const estimatedApbnRevenueT = round1(
    (activeMetrics.revenuePctGdp / 100) * REFERENCE_NOMINAL_GDP_T
  );

  // 5-year reform projection: Status Quo vs Coretax Digitalization (+6%/yr enforcement, -2.5%/yr informality)
  const fiveYearProjection: LafferProjectionYear[] = [];
  for (let y = 1; y <= 5; y += 1) {
    const t = y - 1;
    const basePt = evaluateLafferPoint(p.effectiveTaxRatePct, {
      ...p,
      initialInformalSharePct: clamp(
        p.initialInformalSharePct + t * 0.4,
        10,
        65
      ),
    });
    const reformEnf = clamp(p.taxEnforcementIndexPct + t * 6.5, 10, 95);
    const reformInf = clamp(p.initialInformalSharePct - t * 2.6, 10, 65);
    const reformPt = evaluateLafferPoint(p.effectiveTaxRatePct, {
      ...p,
      taxEnforcementIndexPct: reformEnf,
      initialInformalSharePct: reformInf,
    });
    fiveYearProjection.push({
      yearLabel: `Tahun ${y}`,
      yearIndex: y,
      baselineTaxRatioPct: basePt.revenuePctGdp,
      reformTaxRatioPct: reformPt.revenuePctGdp,
      baselineInformalPct: basePt.informalSharePct,
      reformInformalPct: reformPt.informalSharePct,
    });
  }

  const diagnosisText =
    lafferZone === "Zona Prohibitive"
      ? `Tarif efektif ${p.effectiveTaxRatePct}% sudah melewati puncak Kurva Laffer (${optimalTaxRatePct}%). Setiap kenaikan +1% tarif justru mengurangi rasio pajak (${marginalRevenueSlope}% PDB) akibat pelarian ke sektor informal (${activeMetrics.informalSharePct}%) dan distorsi output.`
      : lafferZone === "Dekat Puncak Optimal"
        ? `Tarif aktif ${p.effectiveTaxRatePct}% berada tepat di sekitar puncak Kurva Laffer (${optimalTaxRatePct}%). Ruang penerimaan tambahan dari menaikkan tarif hampir nol; ekspansi penerimaan harus bertumpu pada perluasan basis formal.`
        : `Ekonomi berada di ${lafferZone} (${p.effectiveTaxRatePct}% < puncak ${optimalTaxRatePct}%). Kenaikan tarif masih menambah rasio pajak (+${marginalRevenueSlope}% PDB per +1% tarif), tetapi kebocoran sektor informal menelan potensi sebesar ${activeMetrics.evasionLeakagePct}% PDB.`;

  const strongEnd = evaluateLafferPoint(p.effectiveTaxRatePct, p, 90);
  const enforcementGainPct = round2(
    Math.max(0, strongEnd.revenuePctGdp - activeMetrics.revenuePctGdp)
  );
  const reformStrategyText = `Dengan menaikkan indeks penegakan & digitalisasi pajak (mis. Coretax) dari ${p.taxEnforcementIndexPct}% ke 90% pada tarif tetap ${p.effectiveTaxRatePct}%, rasio pajak berpotensi naik +${enforcementGainPct}% PDB menjadi ${strongEnd.revenuePctGdp}% PDB tanpa memicu beban tarif baru.`;

  return {
    params: p,
    taxRatioPct: activeMetrics.revenuePctGdp,
    estimatedApbnRevenueT,
    optimalTaxRatePct,
    maxTaxRevenuePct: round2(maxTaxRevenuePct),
    revenueGapToPeakPct,
    lafferZone,
    formalBaseSharePct: activeMetrics.formalBaseSharePct,
    informalShadowSharePct: activeMetrics.informalSharePct,
    evasionLeakagePct: activeMetrics.evasionLeakagePct,
    deadweightLossPct: activeMetrics.deadweightLossPct,
    realOutputIndex: activeMetrics.realOutputIndex,
    marginalRevenueSlope,
    curve,
    fiveYearProjection,
    diagnosisText,
    reformStrategyText,
  };
}

export function buildEnforcementSensitivity(
  baseParams: LafferTaxParams
): LafferSensitivityPoint[] {
  const levels = [15, 30, 45, 60, 75, 90];
  return levels.map((enf) => {
    const sim = runLafferSimulation({
      ...baseParams,
      taxEnforcementIndexPct: enf,
    });
    return {
      paramValuePct: enf,
      taxRatioPct: sim.taxRatioPct,
      optimalTaxRatePct: sim.optimalTaxRatePct,
      maxTaxRevenuePct: sim.maxTaxRevenuePct,
      informalShadowSharePct: sim.informalShadowSharePct,
    };
  });
}

export function buildInformalitySensitivity(
  baseParams: LafferTaxParams
): LafferSensitivityPoint[] {
  const levels = [15, 25, 35, 45, 55, 65];
  return levels.map((inf) => {
    const sim = runLafferSimulation({
      ...baseParams,
      initialInformalSharePct: inf,
    });
    return {
      paramValuePct: inf,
      taxRatioPct: sim.taxRatioPct,
      optimalTaxRatePct: sim.optimalTaxRatePct,
      maxTaxRevenuePct: sim.maxTaxRevenuePct,
      informalShadowSharePct: sim.informalShadowSharePct,
    };
  });
}

export function loadSavedLafferScenarios(): SavedLafferScenario[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_LAFFER_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLafferScenario(
  name: string,
  activeCase: LafferCaseStudy,
  params: LafferTaxParams,
  result: LafferSimulationResult
): SavedLafferScenario[] {
  const existing = loadSavedLafferScenarios();
  const nextItem: SavedLafferScenario = {
    id: `laffer_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name,
    caseId: activeCase.id,
    caseLabel: activeCase.shortLabel,
    params: { ...params },
    taxRatioPct: result.taxRatioPct,
    optimalTaxRatePct: result.optimalTaxRatePct,
    informalShadowSharePct: result.informalShadowSharePct,
    lafferZone: result.lafferZone,
    createdAt: new Date().toISOString(),
  };
  const updated = [nextItem, ...existing].slice(0, 6);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_LAFFER_KEY, JSON.stringify(updated));
    } catch {
      // ignore storage errors
    }
  }
  return updated;
}

export function deleteLafferScenario(id: string): SavedLafferScenario[] {
  const next = loadSavedLafferScenarios().filter((s) => s.id !== id);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_LAFFER_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }
  return next;
}

export function clearLafferScenarios(): SavedLafferScenario[] {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(STORAGE_LAFFER_KEY);
    } catch {
      // ignore storage errors
    }
  }
  return [];
}
