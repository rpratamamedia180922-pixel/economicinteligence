export type PhillipsRegimeLevel =
  | "Soft Landing"
  | "Disinflasi Terkelola"
  | "Disinflasi Mahal"
  | "Risiko Stagflasi";

export interface LaborMarketProfile {
  id: string;
  country: string;
  shortLabel: string;
  code: string;
  periodLabel: string;
  inflationTargetPct: number;
  baseNairuPct: number;
  initialInflationPct: number;
  initialUnemploymentPct: number;
  /** Baseline informal employment share (% of workforce) */
  informalSharePct: number;
  okunBeta: number;
  defaultAnchorWeight: number;
  defaultKappa: number;
  defaultKaitzRatio: number;
  defaultInformalAbsorption: number;
  noteId: string;
}

export interface PhillipsParams {
  /** Central bank expectation anchoring credibility (0 = purely adaptive .. 1 = anchored) */
  anchorWeight: number;
  /** Short-run Phillips curve slope κ (0.15 flat .. 1.20 steep) */
  phillipsSlope: number;
  /** Peak cost-push supply shock ν_t in percentage points (-2..+6) */
  supplyShockPct: number;
  /** Quarterly persistence of supply shock (0.30..0.90) */
  shockPersistence: number;
  /** Monetary policy disinflation aggressiveness (0.10..1.20) */
  disinflationAggression: number;
  /** Minimum wage to median wage ratio (Kaitz index, 0.35..0.85) */
  minWageKaitzRatio: number;
  /** Informal sector shock absorption capacity (0..0.80) */
  informalShockAbsorption: number;
  /** Automatic wage indexation to past inflation (0..0.85) */
  wageIndexation: number;
}

export interface PhillipsPresetDef {
  id: string;
  label: string;
  description: string;
  params: Partial<PhillipsParams>;
}

export interface PhillipsTimelinePoint {
  quarter: number;
  label: string;
  inflationPct: number;
  expectedInflationPct: number;
  unemploymentPct: number;
  effectiveNairuPct: number;
  supplyShockPct: number;
  okunOutputGapPct: number;
  informalSharePct: number;
  realWageGrowthPct: number;
}

export interface PhillipsSimulationOutcome {
  timeline: PhillipsTimelinePoint[];
  shortRunCurveInitial: Array<[number, number]>;
  shortRunCurveFinal: Array<[number, number]>;
  finalInflationPct: number;
  peakInflationPct: number;
  finalUnemploymentPct: number;
  peakUnemploymentPct: number;
  effectiveNairuPct: number;
  sacrificeRatio: number;
  cumulativeOutputLossPct: number;
  informalDeltaPp: number;
  finalInformalSharePct: number;
  regimeLabel: PhillipsRegimeLevel;
  narrativeId: string;
}

export interface AnchorSensitivityPoint {
  anchorPct: number;
  sacrificeRatio: number;
  peakUnemploymentPct: number;
  peakInflationPct: number;
  cumulativeOutputLossPct: number;
}

export interface KappaSensitivityPoint {
  kappa: number;
  sacrificeRatio: number;
  peakUnemploymentPct: number;
  finalInflationPct: number;
  cumulativeOutputLossPct: number;
}

export interface PhillipsHistoricalCase {
  id: string;
  profileId: string;
  country: string;
  period: string;
  episodeTitle: string;
  regimeLabel: PhillipsRegimeLevel;
  keyLessonId: string;
  histPeakInflationPct: number;
  histPeakUnemploymentPct: number;
  histSacrificeRatio: number;
  suggestedParams: PhillipsParams;
}

export interface SavedPhillipsScenario {
  id: string;
  name: string;
  createdAt: string;
  profileId: string;
  countryLabel: string;
  finalInflationPct: number;
  peakUnemploymentPct: number;
  effectiveNairuPct: number;
  sacrificeRatio: number;
  informalDeltaPp: number;
  regimeLabel: PhillipsRegimeLevel;
  params: PhillipsParams;
}

const STORAGE_PHILLIPS_KEY = "ei_phillips_scenarios_v1";
const MAX_SAVED_SCENARIOS = 6;
const HORIZON_QUARTERS = 20;

function round1(n: number): number {
  return Math.round((n + Number.EPSILON) * 10) / 10;
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

export function computeEffectiveNairu(
  profile: LaborMarketProfile,
  minWageKaitzRatio: number,
  informalShockAbsorption: number
): number {
  const kaitz = clamp(minWageKaitzRatio, 0.35, 0.85);
  const absCap = clamp(informalShockAbsorption, 0, 0.8);
  // Above 0.50 Kaitz ratio, minimum wage begins creating formal structural wedge
  const excess = Math.max(0, kaitz - 0.5);
  const nairuPenalty = excess * 8.2 * (1 - absCap * 0.58);
  return round2(clamp(profile.baseNairuPct + nairuPenalty, 1.8, 18.0));
}

function buildShortRunCurve(
  expectedPi: number,
  kappa: number,
  nairu: number
): Array<[number, number]> {
  const minU = Math.max(1.0, Math.floor(nairu - 3.0));
  const maxU = Math.ceil(nairu + 6.5);
  const pts: Array<[number, number]> = [];
  for (let u = minU; u <= maxU + 0.01; u += 0.5) {
    const pi = expectedPi - kappa * (u - nairu);
    pts.push([round2(u), round2(clamp(pi, -4, 75))]);
  }
  return pts;
}

export function classifyPhillipsRegime(
  peakInflation: number,
  target: number,
  peakUnemp: number,
  effectiveNairu: number,
  sacrificeRatio: number
): PhillipsRegimeLevel {
  const infOver = peakInflation - target;
  const uOver = peakUnemp - effectiveNairu;
  if (infOver >= 4.5 && uOver >= 2.2) return "Risiko Stagflasi";
  if (sacrificeRatio >= 2.1 || uOver >= 3.2) return "Disinflasi Mahal";
  if (uOver >= 1.2 || sacrificeRatio >= 0.9) return "Disinflasi Terkelola";
  return "Soft Landing";
}

/**
 * 20-quarter expectations-augmented Phillips Curve with formal–informal
 * reallocation, minimum-wage Kaitz wedge, wage indexation, and Okun's Law.
 */
export function runPhillipsSimulation(
  profile: LaborMarketProfile,
  rawParams: PhillipsParams
): PhillipsSimulationOutcome {
  const anchor = clamp(rawParams.anchorWeight, 0, 1);
  const kappa = clamp(rawParams.phillipsSlope, 0.15, 1.2);
  const shockPeak = clamp(rawParams.supplyShockPct, -2, 6);
  const persist = clamp(rawParams.shockPersistence, 0.3, 0.9);
  const aggression = clamp(rawParams.disinflationAggression, 0.1, 1.2);
  const kaitz = clamp(rawParams.minWageKaitzRatio, 0.35, 0.85);
  const informalAbs = clamp(rawParams.informalShockAbsorption, 0, 0.8);
  const indexation = clamp(rawParams.wageIndexation, 0, 0.85);

  const target = profile.inflationTargetPct;
  const effNairu = computeEffectiveNairu(profile, kaitz, informalAbs);
  const kaitzExcess = Math.max(0, kaitz - 0.5);

  // Effective credibility eroded slightly by backward wage indexation
  const anchorEff = clamp(anchor * (1 - indexation * 0.42), 0, 1);

  const timeline: PhillipsTimelinePoint[] = [];

  let piPrev = profile.initialInflationPct;
  let piExpPrev =
    anchorEff * target + (1 - anchorEff) * profile.initialInflationPct;
  let uPrev = profile.initialUnemploymentPct;
  let informalPrev = profile.informalSharePct;

  let peakInf = piPrev;
  let peakU = uPrev;
  let cumExcessUnempYears = 0;
  let cumOutputLoss = 0;

  const initialCurveExp = piExpPrev;

  for (let t = 0; t <= HORIZON_QUARTERS; t++) {
    const supplyShock =
      t === 0 ? 0 : shockPeak * Math.pow(persist, t - 1);

    let pi = piPrev;
    let piExp = piExpPrev;
    let u = uPrev;

    if (t > 0) {
      // Expectation update: blend of central bank target & adaptive inflation history
      piExp =
        anchorEff * target +
        (1 - anchorEff) * (0.72 * piPrev + 0.28 * piExpPrev);

      // Central bank monetary policy reaction pushes unemployment relative to NAIRU
      const infGap = piPrev - target;
      const shockBias = Math.max(0, supplyShock) * 0.22 * (1 - anchorEff * 0.55);
      const targetU =
        effNairu +
        aggression *
          (infGap > 0
            ? Math.min(8.5, infGap * 0.48)
            : Math.max(-2.0, infGap * 0.3)) +
        shockBias;

      // Smooth quarterly labor adjustment
      u = clamp(uPrev + (targetU - uPrev) * 0.40, 1.2, 24.0);

      // Expectations-augmented Phillips curve + supply shock + indexation spillover
      const indexSpill = indexation * 0.24 * (piPrev - target);
      pi = clamp(
        piExp - kappa * (u - effNairu) + supplyShock + indexSpill,
        -3.5,
        80.0
      );
    }

    const uGap = u - effNairu;
    const outputGap = -profile.okunBeta * uGap;

    // Informal sector expands when Kaitz minimum wage binds or formal unemployment rises
    const informalTarget = clamp(
      profile.informalSharePct +
        kaitzExcess * 24.0 * informalAbs +
        Math.max(0, uGap) * (1.8 * informalAbs),
      4.0,
      78.0
    );
    const informal =
      t === 0
        ? profile.informalSharePct
        : informalPrev + (informalTarget - informalPrev) * 0.34;

    // Stylized real wage growth: tight labor helps, unanticipated inflation erodes
    const realWageGrowth =
      0.8 - 0.38 * uGap - 0.45 * (pi - piExp) + kaitzExcess * 1.4;

    if (t > 0) {
      peakInf = Math.max(peakInf, pi);
      peakU = Math.max(peakU, u);
      if (uGap > 0) {
        cumExcessUnempYears += uGap / 4;
      }
      if (outputGap < 0) {
        cumOutputLoss += Math.abs(outputGap) / 4;
      }
    }

    timeline.push({
      quarter: t,
      label: `Q${t}`,
      inflationPct: round2(pi),
      expectedInflationPct: round2(piExp),
      unemploymentPct: round2(u),
      effectiveNairuPct: effNairu,
      supplyShockPct: round2(supplyShock),
      okunOutputGapPct: round2(outputGap),
      informalSharePct: round2(informal),
      realWageGrowthPct: round2(realWageGrowth),
    });

    piPrev = pi;
    piExpPrev = piExp;
    uPrev = u;
    informalPrev = informal;
  }

  const last = timeline[timeline.length - 1];
  const disinflationDone = Math.max(0.5, peakInf - last.inflationPct);
  const sacrificeRatio =
    peakInf > target + 0.35
      ? round2(clamp(cumExcessUnempYears / disinflationDone, 0, 12))
      : round2(cumExcessUnempYears);

  const regimeLabel = classifyPhillipsRegime(
    peakInf,
    target,
    peakU,
    effNairu,
    sacrificeRatio
  );

  const informalDeltaPp = round2(last.informalSharePct - profile.informalSharePct);
  const narrativeId = `Pada profil ${profile.shortLabel} (jangkar ekspektasi ${Math.round(
    anchor * 100
  )}%, κ=${kappa.toFixed(2)}), inflasi bergerak menuju ${last.inflationPct.toFixed(
    1
  )}% (puncak ${peakInf.toFixed(1)}%) dengan pengangguran memuncak di ${peakU.toFixed(
    1
  )}% terhadap NAIRU efektif ${effNairu.toFixed(
    2
  )}%. Rasio pengorbanan tercatat ${sacrificeRatio.toFixed(
    2
  )} tahun-persen per 1 pp disinflasi (status: ${regimeLabel}).`;

  return {
    timeline,
    shortRunCurveInitial: buildShortRunCurve(initialCurveExp, kappa, effNairu),
    shortRunCurveFinal: buildShortRunCurve(last.expectedInflationPct, kappa, effNairu),
    finalInflationPct: last.inflationPct,
    peakInflationPct: round2(peakInf),
    finalUnemploymentPct: last.unemploymentPct,
    peakUnemploymentPct: round2(peakU),
    effectiveNairuPct: effNairu,
    sacrificeRatio,
    cumulativeOutputLossPct: round2(cumOutputLoss),
    informalDeltaPp,
    finalInformalSharePct: last.informalSharePct,
    regimeLabel,
    narrativeId,
  };
}

export function buildAnchorSensitivitySweep(
  profile: LaborMarketProfile,
  baseParams: PhillipsParams
): AnchorSensitivityPoint[] {
  const weights = [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875, 1.0];
  return weights.map((w) => {
    const out = runPhillipsSimulation(profile, {
      ...baseParams,
      anchorWeight: w,
    });
    return {
      anchorPct: Math.round(w * 100),
      sacrificeRatio: out.sacrificeRatio,
      peakUnemploymentPct: out.peakUnemploymentPct,
      peakInflationPct: out.peakInflationPct,
      cumulativeOutputLossPct: out.cumulativeOutputLossPct,
    };
  });
}

export function buildKappaSensitivitySweep(
  profile: LaborMarketProfile,
  baseParams: PhillipsParams
): KappaSensitivityPoint[] {
  const kappas = [0.15, 0.28, 0.4, 0.55, 0.7, 0.85, 1.0, 1.15];
  return kappas.map((k) => {
    const out = runPhillipsSimulation(profile, {
      ...baseParams,
      phillipsSlope: k,
    });
    return {
      kappa: k,
      sacrificeRatio: out.sacrificeRatio,
      peakUnemploymentPct: out.peakUnemploymentPct,
      finalInflationPct: out.finalInflationPct,
      cumulativeOutputLossPct: out.cumulativeOutputLossPct,
    };
  });
}

export const LABOR_MARKET_PROFILES: LaborMarketProfile[] = [
  {
    id: "idn_modern",
    country: "Indonesia (Pasca-Pandemi & Sektor Informal)",
    shortLabel: "Indonesia",
    code: "IDN",
    periodLabel: "2021–2025 · Terkalibrasi BPS/BI",
    inflationTargetPct: 2.5,
    baseNairuPct: 5.1,
    initialInflationPct: 5.2,
    initialUnemploymentPct: 5.3,
    informalSharePct: 58.0,
    okunBeta: 1.6,
    defaultAnchorWeight: 0.68,
    defaultKappa: 0.45,
    defaultKaitzRatio: 0.58,
    defaultInformalAbsorption: 0.62,
    noteId: "Sektor informal mencakup lebih dari separuh tenaga kerja sehingga berfungsi sebagai peredam pengangguran terbuka sekaligus mengurangi daya tekan upah formal.",
  },
  {
    id: "usa_volcker",
    country: "Amerika Serikat (Disinflasi Volcker)",
    shortLabel: "AS Volcker",
    code: "US79",
    periodLabel: "1979–1983 · Ekspektasi Adaptif",
    inflationTargetPct: 3.0,
    baseNairuPct: 6.0,
    initialInflationPct: 11.4,
    initialUnemploymentPct: 5.8,
    informalSharePct: 8.0,
    okunBeta: 2.0,
    defaultAnchorWeight: 0.22,
    defaultKappa: 0.42,
    defaultKaitzRatio: 0.44,
    defaultInformalAbsorption: 0.12,
    noteId: "Karena ekspektasi inflasi lepas jangkar setelah era 1970-an, penurunan inflasi menuntut resesi tajam dan lonjakan pengangguran di atas 10%.",
  },
  {
    id: "usa_soft",
    country: "Amerika Serikat (Siklus 2021–2024)",
    shortLabel: "AS Modern",
    code: "US22",
    periodLabel: "2021–2024 · Soft Landing",
    inflationTargetPct: 2.0,
    baseNairuPct: 4.1,
    initialInflationPct: 7.4,
    initialUnemploymentPct: 3.6,
    informalSharePct: 10.0,
    okunBeta: 2.0,
    defaultAnchorWeight: 0.82,
    defaultKappa: 0.62,
    defaultKaitzRatio: 0.36,
    defaultInformalAbsorption: 0.15,
    noteId: "Jangkar ekspektasi jangka panjang yang kredibel membantu meredam inflasi dengan kenaikan pengangguran yang sangat terbatas.",
  },
  {
    id: "jpn_deflation",
    country: "Jepang (Inflasi Rendah Kronis)",
    shortLabel: "Jepang",
    code: "JPN",
    periodLabel: "1995–2022 · Kurva Datar",
    inflationTargetPct: 2.0,
    baseNairuPct: 2.8,
    initialInflationPct: 0.2,
    initialUnemploymentPct: 3.1,
    informalSharePct: 12.0,
    okunBeta: 1.2,
    defaultAnchorWeight: 0.45,
    defaultKappa: 0.22,
    defaultKaitzRatio: 0.45,
    defaultInformalAbsorption: 0.2,
    noteId: "Kurva Phillips sangat datar akibat kekakuan upah dan norma kontrak kerja jangka panjang sehingga pengangguran rendah jarang memicu inflasi.",
  },
  {
    id: "deu_hartz",
    country: "Jerman (Pasca-Reformasi Hartz IV)",
    shortLabel: "Jerman",
    code: "DEU",
    periodLabel: "2003–2019 · Penurunan NAIRU",
    inflationTargetPct: 2.0,
    baseNairuPct: 4.4,
    initialInflationPct: 3.8,
    initialUnemploymentPct: 6.2,
    informalSharePct: 11.0,
    okunBeta: 1.7,
    defaultAnchorWeight: 0.76,
    defaultKappa: 0.48,
    defaultKaitzRatio: 0.49,
    defaultInformalAbsorption: 0.14,
    noteId: "Reformasi fleksibilitas pasar kerja dan lembaga penempatan kerja menurunkan pengangguran struktural (NAIRU) secara bertahap.",
  },
  {
    id: "tur_spiral",
    country: "Turki (Spiral Upah–Inflasi)",
    shortLabel: "Turki",
    code: "TUR",
    periodLabel: "2021–2024 · Indeksasi Tinggi",
    inflationTargetPct: 5.0,
    baseNairuPct: 9.2,
    initialInflationPct: 34.0,
    initialUnemploymentPct: 9.8,
    informalSharePct: 27.0,
    okunBeta: 1.8,
    defaultAnchorWeight: 0.12,
    defaultKappa: 0.52,
    defaultKaitzRatio: 0.68,
    defaultInformalAbsorption: 0.35,
    noteId: "Kombinasi kredibilitas moneter lemah dan indeksasi upah minimum berulang kali memicu spiral ekspektasi inflasi.",
  },
];

export const DEFAULT_PHILLIPS_PARAMS: PhillipsParams = {
  anchorWeight: 0.68,
  phillipsSlope: 0.45,
  supplyShockPct: 1.5,
  shockPersistence: 0.65,
  disinflationAggression: 0.55,
  minWageKaitzRatio: 0.58,
  informalShockAbsorption: 0.62,
  wageIndexation: 0.2,
};

export const PHILLIPS_PRESETS: PhillipsPresetDef[] = [
  {
    id: "soft_landing",
    label: "Soft Landing",
    description: "Jangkar ekspektasi kredibel dengan pengetatan terukur.",
    params: {
      anchorWeight: 0.85,
      phillipsSlope: 0.58,
      supplyShockPct: 1.0,
      shockPersistence: 0.5,
      disinflationAggression: 0.45,
      wageIndexation: 0.1,
    },
  },
  {
    id: "volcker_shock",
    label: "Disinflasi Volcker",
    description: "Ekspektasi adaptif lemah menuntut pengetatan sangat agresif.",
    params: {
      anchorWeight: 0.18,
      phillipsSlope: 0.42,
      supplyShockPct: 2.0,
      shockPersistence: 0.65,
      disinflationAggression: 1.0,
      wageIndexation: 0.45,
    },
  },
  {
    id: "energy_stagflation",
    label: "Stagflasi Energi",
    description: "Guncangan biaya pasokan besar dan bertahan lama.",
    params: {
      anchorWeight: 0.28,
      phillipsSlope: 0.36,
      supplyShockPct: 5.0,
      shockPersistence: 0.82,
      disinflationAggression: 0.55,
      wageIndexation: 0.55,
    },
  },
  {
    id: "wage_spiral",
    label: "Uji Upah Minimum",
    description: "Rasio upah minimum (Kaitz) tinggi di atas produktivitas median.",
    params: {
      minWageKaitzRatio: 0.82,
      wageIndexation: 0.65,
      supplyShockPct: 2.2,
      shockPersistence: 0.65,
    },
  },
];

export const PHILLIPS_HISTORICAL_CASES: PhillipsHistoricalCase[] = [
  {
    id: "hc_idn",
    profileId: "idn_modern",
    country: "Indonesia",
    period: "2021–2025",
    episodeTitle: "Stabilisasi Harga & Bantalan Informal",
    regimeLabel: "Soft Landing",
    keyLessonId: "Inflasi kembali cepat ke rentang sasaran BI sementara sektor informal menahan lonjakan pengangguran terbuka di tengah penyesuaian upah minimum regional.",
    histPeakInflationPct: 5.9,
    histPeakUnemploymentPct: 5.9,
    histSacrificeRatio: 0.55,
    suggestedParams: {
      anchorWeight: 0.72,
      phillipsSlope: 0.45,
      supplyShockPct: 1.6,
      shockPersistence: 0.58,
      disinflationAggression: 0.5,
      minWageKaitzRatio: 0.58,
      informalShockAbsorption: 0.62,
      wageIndexation: 0.22,
    },
  },
  {
    id: "hc_volcker",
    profileId: "usa_volcker",
    country: "AS (Volcker)",
    period: "1979–1983",
    episodeTitle: "Disinflasi Agresif Pasca-Krisis Minyak",
    regimeLabel: "Disinflasi Mahal",
    keyLessonId: "Mengembalikan kredibilitas bank sentral ketika ekspektasi sudah lepas jangkar membutuhkan biaya pengangguran dan output yang sangat tinggi.",
    histPeakInflationPct: 14.8,
    histPeakUnemploymentPct: 10.8,
    histSacrificeRatio: 2.4,
    suggestedParams: {
      anchorWeight: 0.2,
      phillipsSlope: 0.42,
      supplyShockPct: 2.8,
      shockPersistence: 0.7,
      disinflationAggression: 0.95,
      minWageKaitzRatio: 0.44,
      informalShockAbsorption: 0.12,
      wageIndexation: 0.48,
    },
  },
  {
    id: "hc_us_soft",
    profileId: "usa_soft",
    country: "AS (Modern)",
    period: "2021–2024",
    episodeTitle: "Normalisasi Rantai Pasok & Soft Landing",
    regimeLabel: "Soft Landing",
    keyLessonId: "Saat masyarakat tetap percaya inflasi jangka panjang akan kembali ke 2%, kurva Phillips jangka pendek tidak melompat liar meski inflasi sempat tinggi.",
    histPeakInflationPct: 9.1,
    histPeakUnemploymentPct: 4.3,
    histSacrificeRatio: 0.35,
    suggestedParams: {
      anchorWeight: 0.85,
      phillipsSlope: 0.62,
      supplyShockPct: 2.2,
      shockPersistence: 0.48,
      disinflationAggression: 0.52,
      minWageKaitzRatio: 0.36,
      informalShockAbsorption: 0.15,
      wageIndexation: 0.12,
    },
  },
  {
    id: "hc_jpn",
    profileId: "jpn_deflation",
    country: "Jepang",
    period: "1995–2022",
    episodeTitle: "Kurva Phillips Datar Kronis",
    regimeLabel: "Soft Landing",
    keyLessonId: "Pasar tenaga kerja ketat tanpa kenaikan ekspektasi upah membuat inflasi tetap jinak mendekati nol selama hampir tiga dekade.",
    histPeakInflationPct: 2.5,
    histPeakUnemploymentPct: 5.4,
    histSacrificeRatio: 0.2,
    suggestedParams: {
      anchorWeight: 0.42,
      phillipsSlope: 0.2,
      supplyShockPct: 0.4,
      shockPersistence: 0.45,
      disinflationAggression: 0.3,
      minWageKaitzRatio: 0.45,
      informalShockAbsorption: 0.2,
      wageIndexation: 0.08,
    },
  },
  {
    id: "hc_deu",
    profileId: "deu_hartz",
    country: "Jerman",
    period: "2003–2019",
    episodeTitle: "Reformasi Struktural Hartz IV",
    regimeLabel: "Disinflasi Terkelola",
    keyLessonId: "Mengurangi friksi pencarian kerja menurunkan NAIRU struktural secara permanen tanpa memicu gejolak inflasi.",
    histPeakInflationPct: 3.3,
    histPeakUnemploymentPct: 11.2,
    histSacrificeRatio: 1.1,
    suggestedParams: {
      anchorWeight: 0.78,
      phillipsSlope: 0.48,
      supplyShockPct: 0.8,
      shockPersistence: 0.5,
      disinflationAggression: 0.55,
      minWageKaitzRatio: 0.49,
      informalShockAbsorption: 0.14,
      wageIndexation: 0.16,
    },
  },
  {
    id: "hc_tur",
    profileId: "tur_spiral",
    country: "Turki",
    period: "2021–2024",
    episodeTitle: "Spiral Upah–Harga & Indeksasi",
    regimeLabel: "Risiko Stagflasi",
    keyLessonId: "Penyesuaian upah minimum berulang kali yang tidak diiringi jangkar suku bunga kredibel langsung tertransmisi ke inflasi periode berikutnya.",
    histPeakInflationPct: 75.4,
    histPeakUnemploymentPct: 10.9,
    histSacrificeRatio: 3.1,
    suggestedParams: {
      anchorWeight: 0.1,
      phillipsSlope: 0.5,
      supplyShockPct: 5.5,
      shockPersistence: 0.85,
      disinflationAggression: 0.35,
      minWageKaitzRatio: 0.74,
      informalShockAbsorption: 0.35,
      wageIndexation: 0.8,
    },
  },
];

export function loadSavedPhillipsScenarios(): SavedPhillipsScenario[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_PHILLIPS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.slice(0, MAX_SAVED_SCENARIOS) : [];
  } catch {
    return [];
  }
}

export function savePhillipsScenario(
  name: string,
  profile: LaborMarketProfile,
  params: PhillipsParams,
  outcome: PhillipsSimulationOutcome
): SavedPhillipsScenario[] {
  const existing = loadSavedPhillipsScenarios();
  const cleanName =
    name.trim() || `${profile.shortLabel} · Jangkar ${Math.round(params.anchorWeight * 100)}%`;
  const entry: SavedPhillipsScenario = {
    id: `lp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: cleanName.slice(0, 48),
    createdAt: new Date().toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }),
    profileId: profile.id,
    countryLabel: profile.shortLabel,
    finalInflationPct: outcome.finalInflationPct,
    peakUnemploymentPct: outcome.peakUnemploymentPct,
    effectiveNairuPct: outcome.effectiveNairuPct,
    sacrificeRatio: outcome.sacrificeRatio,
    informalDeltaPp: outcome.informalDeltaPp,
    regimeLabel: outcome.regimeLabel,
    params: { ...params },
  };
  const next = [entry, ...existing].slice(0, MAX_SAVED_SCENARIOS);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_PHILLIPS_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }
  return next;
}

export function deletePhillipsScenario(id: string): SavedPhillipsScenario[] {
  const next = loadSavedPhillipsScenarios().filter((s) => s.id !== id);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_PHILLIPS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }
  return next;
}

export function clearPhillipsScenarios(): SavedPhillipsScenario[] {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(STORAGE_PHILLIPS_KEY);
    } catch {
      // ignore
    }
  }
  return [];
}
