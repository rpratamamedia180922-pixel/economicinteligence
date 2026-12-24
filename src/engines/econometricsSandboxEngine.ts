export interface DataPoint {
  id: string;
  x: number;
  y: number;
  group?: "A" | "B" | "C";
  isOutlier?: boolean;
  isUserAdded?: boolean;
}

export interface OlsResidualPoint {
  id: string;
  x: number;
  y: number;
  yHat: number;
  residual: number;
  group?: "A" | "B" | "C";
  isOutlier?: boolean;
  isUserAdded?: boolean;
}

export interface OlsResult {
  n: number;
  slope: number;
  intercept: number;
  r: number;
  rSquared: number;
  sse: number;
  seSlope: number;
  tStat: number;
  meanX: number;
  meanY: number;
  residuals: OlsResidualPoint[];
}

export interface ConfounderCase {
  id: string;
  title: string;
  shortLabel: string;
  xLabel: string;
  yLabel: string;
  zLabel: string;
  descriptionId: string;
  takeawayId: string;
  /** Deterministic raw triples (x, y, z) */
  data: Array<{ x: number; y: number; z: number }>;
}

export interface ConfounderAnalysis {
  rawOls: OlsResult;
  controlledOls: OlsResult;
  rawPoints: DataPoint[];
  controlledPoints: DataPoint[];
  xZCorr: number;
  yZCorr: number;
  spuriousGapPct: number;
  narrativeId: string;
}

export interface DidPreset {
  id: string;
  title: string;
  shortLabel: string;
  unitLabel: string;
  descriptionId: string;
  treatmentLabel: string;
  controlLabel: string;
  controlPreBase: number;
  commonTrendPerPeriod: number;
  treatmentPreGap: number;
  defaultTrueEffect: number;
  defaultParallelViolation: number;
}

export interface DidResult {
  periods: string[];
  controlSeries: number[];
  treatmentSeries: number[];
  counterfactualSeries: number[];
  controlPre: number;
  controlPost: number;
  treatmentPre: number;
  treatmentPost: number;
  counterfactualPost: number;
  controlDiff: number;
  treatmentDiff: number;
  estimatedDid: number;
  trueCausalEffect: number;
  trendBias: number;
  isParallelSatisfied: boolean;
  narrativeId: string;
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function round3(n: number): number {
  return Math.round((n + Number.EPSILON) * 1000) / 1000;
}

/**
 * Exact Simple Ordinary Least Squares (OLS) regression y = intercept + slope * x.
 */
export function computeOlsRegression(points: DataPoint[]): OlsResult {
  const n = points.length;
  if (n < 2) {
    return {
      n,
      slope: 0,
      intercept: n === 1 ? points[0].y : 0,
      r: 0,
      rSquared: 0,
      sse: 0,
      seSlope: 0,
      tStat: 0,
      meanX: n === 1 ? points[0].x : 0,
      meanY: n === 1 ? points[0].y : 0,
      residuals: points.map((p) => ({
        ...p,
        yHat: p.y,
        residual: 0,
      })),
    };
  }

  const meanX = points.reduce((s, p) => s + p.x, 0) / n;
  const meanY = points.reduce((s, p) => s + p.y, 0) / n;

  let sxx = 0;
  let syy = 0;
  let sxy = 0;
  for (const p of points) {
    const dx = p.x - meanX;
    const dy = p.y - meanY;
    sxx += dx * dx;
    syy += dy * dy;
    sxy += dx * dy;
  }

  const slope = sxx > 1e-9 ? sxy / sxx : 0;
  const intercept = meanY - slope * meanX;

  let sse = 0;
  const residuals: OlsResidualPoint[] = points.map((p) => {
    const yHat = intercept + slope * p.x;
    const residual = p.y - yHat;
    sse += residual * residual;
    return {
      ...p,
      yHat: round2(yHat),
      residual: round2(residual),
    };
  });

  const r = sxx > 1e-9 && syy > 1e-9 ? sxy / Math.sqrt(sxx * syy) : 0;
  const rSquared = syy > 1e-9 ? Math.max(0, Math.min(1, 1 - sse / syy)) : 0;

  const s2 = n > 2 ? sse / (n - 2) : 0;
  const seSlope = sxx > 1e-9 && n > 2 ? Math.sqrt(s2 / sxx) : 0;
  const tStat = seSlope > 1e-9 ? slope / seSlope : 0;

  return {
    n,
    slope: round3(slope),
    intercept: round2(intercept),
    r: round3(r),
    rSquared: round3(rSquared),
    sse: round2(sse),
    seSlope: round3(seSlope),
    tStat: round2(tStat),
    meanX: round2(meanX),
    meanY: round2(meanY),
    residuals,
  };
}

/** Deterministic pseudo-noise for reproducible scatter plots */
const BASE_OFFSETS = [
  -2.4, 3.1, -1.5, 4.2, -3.6, 1.8, -0.9, 2.7, -4.1, 3.5,
  -1.8, 0.7, 3.9, -2.9, 2.2, -1.1, 4.5, -3.2, 1.4, -0.5,
];

export function generateOlsSample(noiseScale = 1.0): DataPoint[] {
  const pts: DataPoint[] = [];
  for (let i = 0; i < 18; i++) {
    const x = 1.2 + i * 0.48;
    const baseY = 12 + 4.4 * x;
    const noise = BASE_OFFSETS[i % BASE_OFFSETS.length] * noiseScale;
    pts.push({
      id: `base_${i}`,
      x: round2(x),
      y: round2(Math.max(2, Math.min(78, baseY + noise))),
    });
  }
  return pts;
}

/**
 * Deterministic Simpson's Paradox dataset:
 * Pooled OLS slope is POSITIVE (~+2.1), while each subgroup (A, B, C) has a NEGATIVE slope (~-2.4)!
 */
export const SIMPSON_PARADOX_SAMPLE: DataPoint[] = [
  // Group A (low X, low Y)
  { id: "sa1", x: 1.0, y: 24, group: "A" },
  { id: "sa2", x: 1.6, y: 22.5, group: "A" },
  { id: "sa3", x: 2.2, y: 20.8, group: "A" },
  { id: "sa4", x: 2.8, y: 19.6, group: "A" },
  { id: "sa5", x: 3.4, y: 18.0, group: "A" },
  { id: "sa6", x: 4.0, y: 16.5, group: "A" },
  // Group B (mid X, mid Y)
  { id: "sb1", x: 3.4, y: 40, group: "B" },
  { id: "sb2", x: 4.0, y: 38.2, group: "B" },
  { id: "sb3", x: 4.6, y: 36.8, group: "B" },
  { id: "sb4", x: 5.2, y: 35.1, group: "B" },
  { id: "sb5", x: 5.8, y: 33.7, group: "B" },
  { id: "sb6", x: 6.4, y: 32.2, group: "B" },
  // Group C (high X, high Y)
  { id: "sc1", x: 5.8, y: 56, group: "C" },
  { id: "sc2", x: 6.4, y: 54.4, group: "C" },
  { id: "sc3", x: 7.0, y: 52.8, group: "C" },
  { id: "sc4", x: 7.6, y: 51.3, group: "C" },
  { id: "sc5", x: 8.2, y: 49.6, group: "C" },
  { id: "sc6", x: 8.8, y: 48.2, group: "C" },
];

export const CONFOUNDER_CASES: ConfounderCase[] = [
  {
    id: "electricity_grades",
    title: "Konsumsi Listrik Rumah vs Skor Ujian Siswa",
    shortLabel: "Listrik & Skor",
    xLabel: "Tagihan Listrik (indeks)",
    yLabel: "Skor Ujian Nasional",
    zLabel: "Pendapatan Keluarga (Z)",
    descriptionId:
      "Data mentah menunjukkan siswa dari rumah bertagihan listrik besar memiliki nilai lebih tinggi. Apakah menambah listrik langsung menaikkan nilai?",
    takeawayId:
      "Setelah pendapatan keluarga dikontrol (FWL), hubungan langsung listrik dan nilai siswa hampir hilang—pendapatan adalah pengganggu utama yang memengaruhi keduanya.",
    data: (() => {
      const rows: Array<{ x: number; y: number; z: number }> = [];
      for (let i = 0; i < 20; i++) {
        const z = 2 + i * 0.4;
        const wx = BASE_OFFSETS[i % BASE_OFFSETS.length];
        const wy = BASE_OFFSETS[(i * 3 + 5) % BASE_OFFSETS.length];
        const x = 1.5 + 1.15 * z + wx * 0.35;
        const y = 44 + 4.1 * z + wy * 0.55;
        rows.push({ x: round2(x), y: round2(y), z: round2(z) });
      }
      return rows;
    })(),
  },
  {
    id: "pharmacy_illness",
    title: "Jumlah Apotek vs Jumlah Kasus Sakit",
    shortLabel: "Apotek & Sakit",
    xLabel: "Jumlah Apotek (unit)",
    yLabel: "Kasus Rawat Jalan",
    zLabel: "Kepadatan Penduduk Kota (Z)",
    descriptionId:
      "Secara kasar, kota dengan lebih banyak apotek justru mencatat laporan sakit lebih tinggi. Apakah apotek menyebabkan orang sakit?",
    takeawayId:
      "Ketika kepadatan penduduk kota dikontrol, korelasi semu tersebut menyusut tajam karena kota padat memang membutuhkan lebih banyak apotek sekaligus memiliki lebih banyak pasien.",
    data: (() => {
      const rows: Array<{ x: number; y: number; z: number }> = [];
      for (let i = 0; i < 20; i++) {
        const z = 1.5 + i * 0.55;
        const wx = BASE_OFFSETS[i % BASE_OFFSETS.length];
        const wy = BASE_OFFSETS[(i * 5 + 3) % BASE_OFFSETS.length];
        const x = 4 + 2.1 * z + wx * 0.45;
        const y = 18 + 5.2 * z + wy * 0.65;
        rows.push({ x: round2(x), y: round2(y), z: round2(z) });
      }
      return rows;
    })(),
  },
  {
    id: "ump_employment",
    title: "Kenaikan UMP Regional vs Pertumbuhan Kerja",
    shortLabel: "UMP & Kerja",
    xLabel: "Kenaikan UMP (%)",
    yLabel: "Pertumbuhan Kerja (%)",
    zLabel: "Pertumbuhan Ekonomi Daerah (Z)",
    descriptionId:
      "Data mentah lintas daerah kadang tampak positif: daerah dengan kenaikan UMP tinggi juga mencetak tambahan lapangan kerja besar.",
    takeawayId:
      "Begitu pertumbuhan ekonomi daerah dikontrol, efek parsial kenaikan UMP yang sangat tinggi terlihat lebih kecil bahkan cenderung sedikit negatif bagi penyerapan kerja jangka pendek.",
    data: (() => {
      const rows: Array<{ x: number; y: number; z: number }> = [];
      for (let i = 0; i < 20; i++) {
        const z = 2.0 + i * 0.26;
        const w = BASE_OFFSETS[i % BASE_OFFSETS.length];
        const x = 2.0 + 0.9 * z + w * 0.35;
        // True slight negative partial effect of X on Y (-0.35), masked by strong positive Z effect
        const y = -0.8 + 1.15 * z - 0.35 * (x - (2.0 + 0.9 * z)) + (i % 2 === 0 ? 0.3 : -0.3);
        rows.push({ x: round2(x), y: round2(y), z: round2(z) });
      }
      return rows;
    })(),
  },
];

/**
 * Exact Frisch-Waugh-Lovell (FWL) partial regression controlling for confounder Z:
 * 1. Regress X on Z -> X_res
 * 2. Regress Y on Z -> Y_res
 * 3. Regress Y_res on X_res -> unbiased partial slope beta_{x|z}
 */
export function computeConfounderAnalysis(c: ConfounderCase): ConfounderAnalysis {
  const rawPoints: DataPoint[] = c.data.map((d, i) => ({
    id: `raw_${i}`,
    x: d.x,
    y: d.y,
  }));
  const rawOls = computeOlsRegression(rawPoints);

  const xzOls = computeOlsRegression(c.data.map((d, i) => ({ id: `xz_${i}`, x: d.z, y: d.x })));
  const yzOls = computeOlsRegression(c.data.map((d, i) => ({ id: `yz_${i}`, x: d.z, y: d.y })));

  const controlledPoints: DataPoint[] = c.data.map((d, i) => ({
    id: `fwl_${i}`,
    x: round3(d.x - (xzOls.intercept + xzOls.slope * d.z)),
    y: round3(d.y - (yzOls.intercept + yzOls.slope * d.z)),
  }));
  const controlledOls = computeOlsRegression(controlledPoints);

  const absRaw = Math.max(0.01, Math.abs(rawOls.slope));
  const spuriousGapPct = Math.round(((rawOls.slope - controlledOls.slope) / absRaw) * 100);

  const narrativeId =
    Math.sign(rawOls.slope) !== Math.sign(controlledOls.slope) && Math.abs(controlledOls.slope) > 0.08
      ? `Pembalikan arah terjadi! Regresi mentah memberi kemiringan ${rawOls.slope.toFixed(2)}, tetapi setelah ${c.zLabel} dikontrol, efek bersih berubah menjadi ${controlledOls.slope.toFixed(2)}.`
      : `Kemiringan mentah (${rawOls.slope.toFixed(2)}) terdistorsi oleh ${c.zLabel}. Setelah dikontrol dengan metode FWL, efek bersih yang tersisa tinggal ${controlledOls.slope.toFixed(2)}.`;

  return {
    rawOls,
    controlledOls,
    rawPoints,
    controlledPoints,
    xZCorr: xzOls.r,
    yZCorr: yzOls.r,
    spuriousGapPct,
    narrativeId,
  };
}

export const DID_PRESETS: DidPreset[] = [
  {
    id: "qris_umkm",
    title: "Perluasan QRIS terhadap Omzet UMKM",
    shortLabel: "QRIS & UMKM",
    unitLabel: "Indeks Omzet Bulanan",
    descriptionId:
      "Membandingkan pasar UMKM yang mulai mengadopsi QRIS dengan pasar kontrol yang masih tunai penuh.",
    treatmentLabel: "UMKM Adopsi QRIS",
    controlLabel: "UMKM Tunai (Kontrol)",
    controlPreBase: 100,
    commonTrendPerPeriod: 2.5,
    treatmentPreGap: 10,
    defaultTrueEffect: 14,
    defaultParallelViolation: 0,
  },
  {
    id: "toll_road",
    title: "Pembangunan Jalan Tol terhadap Harga Lahan",
    shortLabel: "Jalan Tol",
    unitLabel: "Indeks Harga Lahan",
    descriptionId:
      "Mengevaluasi lonjakan harga lahan di sekitar simpang susun tol baru dibanding kecamatan sejenis tanpa akses tol.",
    treatmentLabel: "Dekat Akses Tol",
    controlLabel: "Wilayah Kontrol",
    controlPreBase: 100,
    commonTrendPerPeriod: 3.0,
    treatmentPreGap: 15,
    defaultTrueEffect: 22,
    defaultParallelViolation: 4,
  },
  {
    id: "ump_regional",
    title: "Uji Coba Kenaikan UMP Regional",
    shortLabel: "Kenaikan UMP",
    unitLabel: "Indeks Penyerapan Kerja",
    descriptionId:
      "Membandingkan dinamika kesempatan kerja di provinsi dengan lonjakan UMP tinggi vs provinsi bertetangga.",
    treatmentLabel: "UMP Naik Tinggi",
    controlLabel: "Provinsi Kontrol",
    controlPreBase: 100,
    commonTrendPerPeriod: 1.8,
    treatmentPreGap: 6,
    defaultTrueEffect: -5,
    defaultParallelViolation: 0,
  },
  {
    id: "vokasi_prakerja",
    title: "Program Vokasi terhadap Pendapatan Lulusan",
    shortLabel: "Program Vokasi",
    unitLabel: "Indeks Pendapatan",
    descriptionId:
      "Mengukur tambahan pendapatan peserta pelatihan vokasi relatif terhadap kelompok pendaftar pembanding.",
    treatmentLabel: "Peserta Vokasi",
    controlLabel: "Kelompok Kontrol",
    controlPreBase: 100,
    commonTrendPerPeriod: 2.0,
    treatmentPreGap: 4,
    defaultTrueEffect: 11,
    defaultParallelViolation: 2,
  },
];

/**
 * Difference-in-Differences (DiD) evaluator across 6 periods:
 * Pre-policy: t-3, t-2, t-1 (index 0,1,2)
 * Post-policy: t+1, t+2, t+3 (index 3,4,5)
 */
export function computeDidAnalysis(
  preset: DidPreset,
  trueCausalEffect: number,
  parallelViolationPerPost = 0
): DidResult {
  const periods = ["t−3", "t−2", "t−1", "t+1", "t+2", "t+3"];
  const controlSeries: number[] = [];
  const treatmentSeries: number[] = [];
  const counterfactualSeries: number[] = [];

  for (let i = 0; i < 6; i++) {
    const isPost = i >= 3;
    const cVal = preset.controlPreBase + preset.commonTrendPerPeriod * i;
    const cfVal = cVal + preset.treatmentPreGap;
    // Slight pre-trend drift when parallelViolation != 0 so visual slope differs clearly
    const drift =
      isPost
        ? parallelViolationPerPost * (i - 2)
        : (parallelViolationPerPost * 0.4) * (i - 2);
    const tVal = cfVal + drift + (isPost ? trueCausalEffect : 0);

    controlSeries.push(round2(cVal));
    counterfactualSeries.push(round2(cfVal));
    treatmentSeries.push(round2(tVal));
  }

  // Standard 2x2 DiD between last pre period (t-1, idx 2) and final post period (t+3, idx 5)
  const controlPre = controlSeries[2];
  const controlPost = controlSeries[5];
  const treatmentPre = treatmentSeries[2];
  const treatmentPost = treatmentSeries[5];
  const counterfactualPost = counterfactualSeries[5];

  const controlDiff = round2(controlPost - controlPre);
  const treatmentDiff = round2(treatmentPost - treatmentPre);
  const estimatedDid = round2(treatmentDiff - controlDiff);
  const trendBias = round2(estimatedDid - trueCausalEffect);
  const isParallelSatisfied = Math.abs(parallelViolationPerPost) < 0.25;

  const narrativeId = isParallelSatisfied
    ? `Asumsi tren paralel terpenuhi. Selisih perubahan kelompok perlakuan (${treatmentDiff >= 0 ? "+" : ""}${treatmentDiff}) dikurangi kelompok kontrol (${controlDiff >= 0 ? "+" : ""}${controlDiff}) menghasilkan efek kausal bersih DiD sebesar ${estimatedDid >= 0 ? "+" : ""}${estimatedDid} (akurat mendekati efek asli ${trueCausalEffect >= 0 ? "+" : ""}${trueCausalEffect}).`
    : `Peringatan bias! Karena tren awal kedua kelompok tidak paralel, estimasi DiD (${estimatedDid >= 0 ? "+" : ""}${estimatedDid}) melenceng sebesar ${trendBias >= 0 ? "+" : ""}${trendBias} dari efek kausal sebenarnya (${trueCausalEffect >= 0 ? "+" : ""}${trueCausalEffect}).`;

  return {
    periods,
    controlSeries,
    treatmentSeries,
    counterfactualSeries,
    controlPre,
    controlPost,
    treatmentPre,
    treatmentPost,
    counterfactualPost,
    controlDiff,
    treatmentDiff,
    estimatedDid,
    trueCausalEffect: round2(trueCausalEffect),
    trendBias,
    isParallelSatisfied,
    narrativeId,
  };
}
