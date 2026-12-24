export type MinskyRiskLevel =
  | "Terkendali"
  | "Rentan"
  | "Rapuh"
  | "Krisis Sistemik";

export interface MinskyProfile {
  id: string;
  country: string;
  shortLabel: string;
  code: string;
  periodLabel: string;
  initialDebtToGdpPct: number;
  baseLeverage: number;
  defaultFxDebtSharePct: number;
  defaultCreditGrowthPct: number;
  defaultLtvCapPct: number;
  defaultRateShockBps: number;
  defaultTriggerQuarter: number;
  supervisionStrength: number; // 0.2 weak .. 1.0 strong
  noteId: string;
}

export interface MinskyParams {
  /** Annual credit expansion appetite (2..22 %) */
  creditGrowthBiasPct: number;
  /** Initial speculative debt-to-equity leverage (1.0..4.5 x) */
  speculativeLeverage: number;
  /** Trigger interest rate tightening shock (0..500 bps) */
  interestRateShockBps: number;
  /** Share of unhedged FX-denominated debt (0..65 %) */
  fxDebtSharePct: number;
  /** Macroprudential LTV cap (55..95 %, lower = stricter brake) */
  macroprudentialLtvCapPct: number;
  /** Fire-sale asset deflation elasticity (0.15..1.00) */
  fireSaleSensitivity: number;
  /** Lender of Last Resort liquidity backstop intensity (0..100 %) */
  lenderOfLastResortPct: number;
  /** Quarter when rate tightening / confidence trigger begins (6..16) */
  triggerQuarter: number;
}

export interface MinskyPresetDef {
  id: string;
  label: string;
  description: string;
  params: Partial<MinskyParams>;
}

export interface MinskyTimelinePoint {
  quarter: number;
  label: string;
  assetPriceIndex: number;
  fundamentalIndex: number;
  bubbleGapPct: number;
  hedgePct: number;
  speculativePct: number;
  ponziPct: number;
  nplPct: number;
  debtToGdpPct: number;
  fxStressIndex: number;
  isMinskyMoment: boolean;
}

export interface MinskySimulationOutcome {
  timeline: MinskyTimelinePoint[];
  peakBubblePct: number;
  maxDrawdownPct: number;
  peakPonziPct: number;
  peakNplPct: number;
  minskyQuarter: number | null;
  equityLossPct: number;
  finalAssetIndex: number;
  finalDebtToGdpPct: number;
  riskLabel: MinskyRiskLevel;
  narrativeId: string;
}

export interface LtvSensitivityPoint {
  ltvCapPct: number;
  peakBubblePct: number;
  peakNplPct: number;
  maxDrawdownPct: number;
  peakPonziPct: number;
}

export interface FxSensitivityPoint {
  fxDebtPct: number;
  maxDrawdownPct: number;
  peakNplPct: number;
  equityLossPct: number;
  minskyQuarter: number | null;
}

export interface MinskyHistoricalCase {
  id: string;
  profileId: string;
  country: string;
  period: string;
  episodeTitle: string;
  riskLabel: MinskyRiskLevel;
  keyLessonId: string;
  histDrawdownPct: number;
  histPeakNplPct: number;
  histFxExposurePct: number;
  suggestedParams: MinskyParams;
}

export interface SavedMinskyScenario {
  id: string;
  name: string;
  createdAt: string;
  profileId: string;
  countryLabel: string;
  peakBubblePct: number;
  maxDrawdownPct: number;
  peakNplPct: number;
  minskyQuarter: number | null;
  riskLabel: MinskyRiskLevel;
  params: MinskyParams;
}

const STORAGE_MINSKY_KEY = "ei_minsky_scenarios_v1";
const MAX_SAVED_SCENARIOS = 6;
const HORIZON_QUARTERS = 24;

function round1(n: number): number {
  return Math.round((n + Number.EPSILON) * 10) / 10;
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function normalizeThreeWay(hedgeRaw: number, specRaw: number, ponziRaw: number): [number, number, number] {
  const h = Math.max(0, hedgeRaw);
  const s = Math.max(0, specRaw);
  const p = Math.max(0, ponziRaw);
  const sum = Math.max(1e-6, h + s + p);
  const hPct = round1((h / sum) * 100);
  const sPct = round1((s / sum) * 100);
  const pPct = round1(Math.max(0, 100 - hPct - sPct));
  return [hPct, sPct, pPct];
}

export function classifyMinskyRisk(
  peakNplPct: number,
  maxDrawdownPct: number,
  minskyQuarter: number | null
): MinskyRiskLevel {
  if (peakNplPct >= 14 || maxDrawdownPct >= 42) return "Krisis Sistemik";
  if (peakNplPct >= 7.5 || maxDrawdownPct >= 26 || minskyQuarter !== null) return "Rapuh";
  if (peakNplPct >= 4.0 || maxDrawdownPct >= 14) return "Rentan";
  return "Terkendali";
}

/**
 * 24-quarter dynamic Hyman Minsky Financial Instability & Irving Fisher
 * debt-deflation simulation capturing credit-driven asset bubbles,
 * Hedge/Speculative/Ponzi drift, unhedged FX balance-sheet amplification,
 * macroprudential LTV brakes, and Lender of Last Resort stabilization.
 */
export function runMinskySimulation(
  profile: MinskyProfile,
  rawParams: MinskyParams
): MinskySimulationOutcome {
  const creditAppetite = clamp(rawParams.creditGrowthBiasPct, 2, 22) / 100;
  const leverage = clamp(rawParams.speculativeLeverage, 1.0, 4.5);
  const rateShock = clamp(rawParams.interestRateShockBps, 0, 500) / 10000; // e.g. 0.03 = 300 bps
  const fxShare = clamp(rawParams.fxDebtSharePct, 0, 65) / 100;
  const ltvCap = clamp(rawParams.macroprudentialLtvCapPct, 55, 95) / 100;
  const fireSale = clamp(rawParams.fireSaleSensitivity, 0.15, 1.0);
  const llr = clamp(rawParams.lenderOfLastResortPct, 0, 100) / 100;
  const triggerQ = Math.round(clamp(rawParams.triggerQuarter, 6, 16));
  const supervision = clamp(profile.supervisionStrength, 0.2, 1.0);

  // Stricter LTV cap (lower number) throttles credit boom multiplier directly
  const ltvBrake = clamp((ltvCap - 0.5) / 0.45, 0.12, 1.0);
  const effCreditBoost = creditAppetite * (0.45 + 0.55 * ltvBrake) * (1.2 - supervision * 0.28);

  const timeline: MinskyTimelinePoint[] = [];

  let fundamental = 100;
  let assetPrice = 100;
  let peakAsset = 100;
  let debtToGdp = profile.initialDebtToGdpPct;
  let npl = 2.0;
  let fxStress = 100;
  let crisisActive = false;
  let minskyQuarter: number | null = null;

  let peakBubble = 0;
  let maxDrawdown = 0;
  let peakPonzi = 0;
  let peakNpl = npl;
  let equityLoss = 0;

  for (let t = 0; t <= HORIZON_QUARTERS; t++) {
    const isTriggered = t >= triggerQ;
    let isMinskyMoment = false;

    if (t > 0) {
      // Steady fundamental growth (~1.0% per quarter nominal)
      fundamental = fundamental * 1.0085;

      // Credit boom builds euphoria before trigger; deleveraging follows after
      const bubbleRatio = (assetPrice - fundamental) / fundamental;
      const rateDrag = isTriggered
        ? rateShock * (1.0 - Math.exp(-(t - triggerQ + 1) / 2.2))
        : 0;

      // FX balance-sheet stress spikes sharply once tightening hits unhedged FX borrowers
      const targetFxStress = isTriggered
        ? 100 + fxShare * 140 * (0.4 + rateShock * 18) * (1 - llr * 0.42)
        : 100;
      fxStress = fxStress + (targetFxStress - fxStress) * (isTriggered ? 0.42 : 0.2);

      // Compute fragility pressure from leverage, credit growth, FX mismatch & bubble gap
      const fxAmp = 1 + fxShare * (fxStress / 100 - 1) * 1.65;
      const debtServiceStress =
        Math.max(0, rateDrag) * (18 + leverage * 8.5) * fxAmp +
        Math.max(0, bubbleRatio) * 0.72;

      if (!isTriggered) {
        // Boom phase: credit growth and collateral feedback inflate asset prices
        const qGrowth =
          0.0085 +
          effCreditBoost * 0.26 * (0.55 + leverage * 0.22) -
          Math.max(0, bubbleRatio - 0.55) * 0.03;
        assetPrice = assetPrice * (1 + qGrowth);
        debtToGdp = debtToGdp * (1 + effCreditBoost * 0.14);
      } else {
        // Post-trigger phase: check if Ponzi/Speculative refinancing fails → Minsky Moment
        const fragility =
          Math.max(0, bubbleRatio) * 0.95 +
          debtServiceStress * 0.45 +
          (leverage - 1.5) * 0.22 * (rateShock * 20);

        if (!crisisActive && fragility > 0.62 && (rateShock >= 0.008 || bubbleRatio > 0.22)) {
          crisisActive = true;
          minskyQuarter = t;
          isMinskyMoment = true;
        }

        if (crisisActive) {
          // Irving Fisher fire-sale spiral, dampened by Lender of Last Resort
          const yearsInCrisis = (t - (minskyQuarter ?? t)) / 4;
          const fade = Math.exp(-yearsInCrisis * (0.78 + llr * 0.65));
          const fireSaleDrop =
            fireSale *
            (0.032 + Math.max(0, bubbleRatio + 0.18) * 0.095 + rateDrag * 1.45) *
            fxAmp *
            (1 - llr * 0.58) *
            fade;
          assetPrice = Math.max(fundamental * 0.52, assetPrice * (1 - fireSaleDrop));
          // Debt ratio shrinks slowly while collateral falls faster (debt-deflation trap)
          debtToGdp = Math.max(profile.initialDebtToGdpPct * 0.72, debtToGdp * (1 - 0.014));
        } else {
          // Soft landing / gradual air-let-out when LTV & rates keep leverage manageable
          const coolDrop = Math.min(0.02, Math.max(0, bubbleRatio) * 0.09 + rateDrag * 0.35);
          assetPrice = Math.max(fundamental * 0.96, assetPrice * (1 + 0.006 - coolDrop));
          debtToGdp = debtToGdp * (1 - 0.004);
        }
      }

      // Compute updated peak & drawdown
      peakAsset = Math.max(peakAsset, assetPrice);
      const dd = ((peakAsset - assetPrice) / Math.max(1, peakAsset)) * 100;
      maxDrawdown = Math.max(maxDrawdown, dd);

      // Update NPL driven by drawdown, rate shock, FX mismatch, mitigated by LLR
      const ddStress = dd / 100;
      const targetNpl = clamp(
        1.8 +
          ddStress * (16 + leverage * 5.2) * (1 + fxShare * 1.45) * (1 - llr * 0.45) +
          rateDrag * 180 * (0.5 + leverage * 0.25) * (1 - supervision * 0.3),
        1.4,
        38.0
      );
      npl = npl + (targetNpl - npl) * (crisisActive ? 0.36 : 0.22);

      // Stylized banking equity loss % from credit losses relative to leverage
      const currentEqLoss = clamp(
        (npl - 2.0) * (1.2 + leverage * 0.55) * (1 - llr * 0.38),
        0,
        92
      );
      equityLoss = Math.max(equityLoss, currentEqLoss);
    }

    const bubbleGapPct = ((assetPrice - fundamental) / fundamental) * 100;
    const rateFactor = isTriggered ? Math.min(1.8, (rateShock * 100) / 2.2) : 0;
    const creditFactor = (effCreditBoost / 0.14) * (leverage / 2.2);

    // Minsky 3-regime composition (%) evolving smoothly over time
    const rawPonzi = clamp(
      4 +
        Math.max(0, bubbleGapPct) * 0.48 +
        creditFactor * 7.5 +
        (crisisActive ? 14 * Math.exp(-(t - (minskyQuarter ?? t)) / 6) : 0) +
        rateFactor * 9.5 * (0.4 + fxShare * 1.3),
      2,
      64
    );
    const rawSpec = clamp(
      18 +
        creditFactor * 14.5 +
        Math.max(0, bubbleGapPct) * 0.32 +
        rateFactor * 8.0 +
        (leverage - 1) * 5.2,
      10,
      58
    );
    const rawHedge = Math.max(6, 100 - rawPonzi - rawSpec);
    const [hedgePct, speculativePct, ponziPct] = normalizeThreeWay(
      rawHedge,
      rawSpec,
      rawPonzi
    );

    peakBubble = Math.max(peakBubble, bubbleGapPct);
    peakPonzi = Math.max(peakPonzi, ponziPct);
    peakNpl = Math.max(peakNpl, npl);

    timeline.push({
      quarter: t,
      label: `Q${t}`,
      assetPriceIndex: round1(assetPrice),
      fundamentalIndex: round1(fundamental),
      bubbleGapPct: round1(bubbleGapPct),
      hedgePct,
      speculativePct,
      ponziPct,
      nplPct: round2(npl),
      debtToGdpPct: round1(debtToGdp),
      fxStressIndex: round1(fxStress),
      isMinskyMoment,
    });
  }

  const last = timeline[timeline.length - 1];
  const riskLabel = classifyMinskyRisk(peakNpl, maxDrawdown, minskyQuarter);

  const momentText =
    minskyQuarter !== null
      ? `Momen Minsky terpicu pada Q${minskyQuarter}`
      : `tidak terjadi kegagalan rollover sistemik (tanpa Momen Minsky)`;

  const narrativeId = `Pada profil ${profile.shortLabel} (LTV maks ${Math.round(
    rawParams.macroprudentialLtvCapPct
  )}%, utang valas ${Math.round(
    rawParams.fxDebtSharePct
  )}%), harga aset memuncak +${peakBubble.toFixed(
    1
  )}% di atas nilai fundamental sebelum ${momentText}. Koreksi maksimum mencapai −${maxDrawdown.toFixed(
    1
  )}% dengan puncak kredit macet (NPL) ${peakNpl.toFixed(
    1
  )}% (status: ${riskLabel}).`;

  return {
    timeline,
    peakBubblePct: round1(peakBubble),
    maxDrawdownPct: round1(maxDrawdown),
    peakPonziPct: round1(peakPonzi),
    peakNplPct: round2(peakNpl),
    minskyQuarter,
    equityLossPct: round1(equityLoss),
    finalAssetIndex: last.assetPriceIndex,
    finalDebtToGdpPct: last.debtToGdpPct,
    riskLabel,
    narrativeId,
  };
}

export function buildLtvSensitivitySweep(
  profile: MinskyProfile,
  baseParams: MinskyParams
): LtvSensitivityPoint[] {
  const caps = [55, 60, 65, 70, 75, 80, 85, 90, 95];
  return caps.map((ltv) => {
    const out = runMinskySimulation(profile, {
      ...baseParams,
      macroprudentialLtvCapPct: ltv,
    });
    return {
      ltvCapPct: ltv,
      peakBubblePct: out.peakBubblePct,
      peakNplPct: out.peakNplPct,
      maxDrawdownPct: out.maxDrawdownPct,
      peakPonziPct: out.peakPonziPct,
    };
  });
}

export function buildFxSensitivitySweep(
  profile: MinskyProfile,
  baseParams: MinskyParams
): FxSensitivityPoint[] {
  const shares = [0, 10, 20, 30, 40, 50, 60, 65];
  return shares.map((fx) => {
    const out = runMinskySimulation(profile, {
      ...baseParams,
      fxDebtSharePct: fx,
    });
    return {
      fxDebtPct: fx,
      maxDrawdownPct: out.maxDrawdownPct,
      peakNplPct: out.peakNplPct,
      equityLossPct: out.equityLossPct,
      minskyQuarter: out.minskyQuarter,
    };
  });
}

export const MINSKY_PROFILES: MinskyProfile[] = [
  {
    id: "idn_1998",
    country: "Indonesia (Krismon 1997–1998)",
    shortLabel: "RI 1998",
    code: "IDN98",
    periodLabel: "1997–1998 · Utang Valas & Sudden Stop",
    initialDebtToGdpPct: 62,
    baseLeverage: 3.1,
    defaultFxDebtSharePct: 48,
    defaultCreditGrowthPct: 18,
    defaultLtvCapPct: 90,
    defaultRateShockBps: 380,
    defaultTriggerQuarter: 10,
    supervisionStrength: 0.34,
    noteId: "Kombinasi utang korporasi valas tanpa lindung nilai, kredit properti cepat, dan depresiasi tajam rupiah memicu lonjakan NPL ekstrem serta restrukturisasi perbankan.",
  },
  {
    id: "usa_2008",
    country: "AS (Subprime / Lehman 2008)",
    shortLabel: "AS 2008",
    code: "USA08",
    periodLabel: "2006–2009 · Sekuritisasi & Leverage",
    initialDebtToGdpPct: 168,
    baseLeverage: 3.6,
    defaultFxDebtSharePct: 6,
    defaultCreditGrowthPct: 16,
    defaultLtvCapPct: 95,
    defaultRateShockBps: 325,
    defaultTriggerQuarter: 11,
    supervisionStrength: 0.56,
    noteId: "Kredit perumahan berisiko tinggi (subprime) dikemas dalam derivatif ber-leverage ekstrem sehingga koreksi harga rumah memicu krisis likuiditas global.",
  },
  {
    id: "jpn_1989",
    country: "Jepang (Gelembung Properti 1989)",
    shortLabel: "Jepang 89",
    code: "JPN89",
    periodLabel: "1986–1995 · Balance-Sheet Recession",
    initialDebtToGdpPct: 185,
    baseLeverage: 3.3,
    defaultFxDebtSharePct: 4,
    defaultCreditGrowthPct: 17,
    defaultLtvCapPct: 92,
    defaultRateShockBps: 350,
    defaultTriggerQuarter: 12,
    supervisionStrength: 0.62,
    noteId: "Kenaikan suku bunga Bank of Japan meletuskan gelembung saham dan tanah, memicu dekade panjang pelunasan utang (balance-sheet recession).",
  },
  {
    id: "usa_2000",
    country: "AS (Gelembung Dot-com 2000)",
    shortLabel: "Dot-com",
    code: "USA00",
    periodLabel: "1998–2002 · Ekuitas Teknologi",
    initialDebtToGdpPct: 122,
    baseLeverage: 1.9,
    defaultFxDebtSharePct: 2,
    defaultCreditGrowthPct: 14,
    defaultLtvCapPct: 75,
    defaultRateShockBps: 175,
    defaultTriggerQuarter: 10,
    supervisionStrength: 0.72,
    noteId: "Valuasi ekuitas teknologi jauh melampaui fundamental, tetapi karena didominasi modal ekuitas (bukan leverage bank), dampak NPL perbankan relatif lebih ringan.",
  },
  {
    id: "usa_2023",
    country: "AS (SVB / Duration Risk 2023)",
    shortLabel: "SVB 2023",
    code: "USA23",
    periodLabel: "2022–2023 · Kenaikan Bunga Cepat",
    initialDebtToGdpPct: 148,
    baseLeverage: 2.7,
    defaultFxDebtSharePct: 3,
    defaultCreditGrowthPct: 11,
    defaultLtvCapPct: 78,
    defaultRateShockBps: 450,
    defaultTriggerQuarter: 8,
    supervisionStrength: 0.7,
    noteId: "Kenaikan suku bunga tercepat dalam 40 tahun menekan harga obligasi jangka panjang dan memicu penarikan dana digital seketika sebelum intervensi LLR.",
  },
  {
    id: "chn_2021",
    country: "Tiongkok (Siklus Properti 2021–2024)",
    shortLabel: "Tiongkok",
    code: "CHN21",
    periodLabel: "2015–2024 · Pengembang & LTV",
    initialDebtToGdpPct: 162,
    baseLeverage: 3.0,
    defaultFxDebtSharePct: 12,
    defaultCreditGrowthPct: 15,
    defaultLtvCapPct: 80,
    defaultRateShockBps: 200,
    defaultTriggerQuarter: 11,
    supervisionStrength: 0.68,
    noteId: "Pengetatan batas utang pengembang (Three Red Lines) meredam gelembung spekulatif tetapi memicu perlambatan tajam di sektor properti dan kredit lokal.",
  },
];

export const DEFAULT_MINSKY_PARAMS: MinskyParams = {
  creditGrowthBiasPct: 16,
  speculativeLeverage: 2.9,
  interestRateShockBps: 300,
  fxDebtSharePct: 38,
  macroprudentialLtvCapPct: 85,
  fireSaleSensitivity: 0.65,
  lenderOfLastResortPct: 35,
  triggerQuarter: 10,
};

export const MINSKY_PRESETS: MinskyPresetDef[] = [
  {
    id: "healthy_cycle",
    label: "Siklus Sehat",
    description: "LTV ketat, leverage moderat, dan pengamanan valas kuat.",
    params: {
      creditGrowthBiasPct: 6,
      speculativeLeverage: 1.4,
      interestRateShockBps: 100,
      fxDebtSharePct: 5,
      macroprudentialLtvCapPct: 60,
      fireSaleSensitivity: 0.35,
      lenderOfLastResortPct: 60,
    },
  },
  {
    id: "krismon_1998",
    label: "Krismon 1998",
    description: "Utang valas tinggi, pengawasan longgar, dan guncangan bunga tajam.",
    params: {
      creditGrowthBiasPct: 19,
      speculativeLeverage: 3.4,
      interestRateShockBps: 400,
      fxDebtSharePct: 52,
      macroprudentialLtvCapPct: 92,
      fireSaleSensitivity: 0.85,
      lenderOfLastResortPct: 20,
      triggerQuarter: 10,
    },
  },
  {
    id: "subprime_2008",
    label: "Subprime 2008",
    description: "Leverage perbankan ekstrem dan batas LTV sangat longgar.",
    params: {
      creditGrowthBiasPct: 17,
      speculativeLeverage: 4.1,
      interestRateShockBps: 350,
      fxDebtSharePct: 8,
      macroprudentialLtvCapPct: 95,
      fireSaleSensitivity: 0.8,
      lenderOfLastResortPct: 45,
      triggerQuarter: 11,
    },
  },
  {
    id: "strong_llr",
    label: "Intervensi LLR Kuat",
    description: "Menguji dampak bantalan likuiditas bank sentral saat krisis pecah.",
    params: {
      lenderOfLastResortPct: 90,
      macroprudentialLtvCapPct: 70,
    },
  },
];

export const MINSKY_HISTORICAL_CASES: MinskyHistoricalCase[] = [
  {
    id: "mc_idn98",
    profileId: "idn_1998",
    country: "Indonesia",
    period: "1997–1998",
    episodeTitle: "Krismon & Utang Korporasi Valas",
    riskLabel: "Krisis Sistemik",
    keyLessonId: "Pelajaran terbesar Indonesia adalah bahaya currency mismatch dan ketiadaan disiplin LTV/pengawasan makroprudensial sebelum modal asing keluar mendadak.",
    histDrawdownPct: 52.0,
    histPeakNplPct: 32.0,
    histFxExposurePct: 48,
    suggestedParams: {
      creditGrowthBiasPct: 18,
      speculativeLeverage: 3.3,
      interestRateShockBps: 400,
      fxDebtSharePct: 50,
      macroprudentialLtvCapPct: 92,
      fireSaleSensitivity: 0.85,
      lenderOfLastResortPct: 20,
      triggerQuarter: 10,
    },
  },
  {
    id: "mc_usa08",
    profileId: "usa_2008",
    country: "AS (Subprime)",
    period: "2006–2009",
    episodeTitle: "Krisis Keuangan Global Lehman",
    riskLabel: "Krisis Sistemik",
    keyLessonId: "Inovasi derivatif menyembunyikan konsentrasi risiko Ponzi di neraca institusi sistemik hingga memaksa intervensi LLR besar-besaran.",
    histDrawdownPct: 46.0,
    histPeakNplPct: 10.5,
    histFxExposurePct: 6,
    suggestedParams: {
      creditGrowthBiasPct: 16,
      speculativeLeverage: 3.9,
      interestRateShockBps: 325,
      fxDebtSharePct: 6,
      macroprudentialLtvCapPct: 95,
      fireSaleSensitivity: 0.78,
      lenderOfLastResortPct: 65,
      triggerQuarter: 11,
    },
  },
  {
    id: "mc_jpn89",
    profileId: "jpn_1989",
    country: "Jepang",
    period: "1986–1995",
    episodeTitle: "Gelembung Tanah & Saham Nikkei",
    riskLabel: "Krisis Sistemik",
    keyLessonId: "Setelah gelembung pecah, nilai agunan anjlok jauh lebih cepat dibanding utang sehingga pemulihan kredit memakan waktu bertahun-tahun.",
    histDrawdownPct: 58.0,
    histPeakNplPct: 8.4,
    histFxExposurePct: 4,
    suggestedParams: {
      creditGrowthBiasPct: 17,
      speculativeLeverage: 3.4,
      interestRateShockBps: 350,
      fxDebtSharePct: 4,
      macroprudentialLtvCapPct: 92,
      fireSaleSensitivity: 0.74,
      lenderOfLastResortPct: 30,
      triggerQuarter: 12,
    },
  },
  {
    id: "mc_usa00",
    profileId: "usa_2000",
    country: "AS (Dot-com)",
    period: "1998–2002",
    episodeTitle: "Koreksi Ekuitas Teknologi",
    riskLabel: "Rapuh",
    keyLessonId: "Koreksi tajam saham tidak selalu menjadi krisis perbankan sistemik apabila spekulasi terutama dibiayai ekuitas dibanding utang bank.",
    histDrawdownPct: 42.0,
    histPeakNplPct: 3.6,
    histFxExposurePct: 2,
    suggestedParams: {
      creditGrowthBiasPct: 12,
      speculativeLeverage: 1.6,
      interestRateShockBps: 175,
      fxDebtSharePct: 2,
      macroprudentialLtvCapPct: 70,
      fireSaleSensitivity: 0.55,
      lenderOfLastResortPct: 55,
      triggerQuarter: 10,
    },
  },
  {
    id: "mc_usa23",
    profileId: "usa_2023",
    country: "AS (SVB)",
    period: "2022–2023",
    episodeTitle: "Risiko Durasi & Penarikan Dana Cepat",
    riskLabel: "Rentan",
    keyLessonId: "Intervensi likuiditas cepat oleh bank sentral (BTFP) terbukti memangkas risiko penularan meski kerugian durasi obligasi tetap nyata.",
    histDrawdownPct: 18.0,
    histPeakNplPct: 4.1,
    histFxExposurePct: 3,
    suggestedParams: {
      creditGrowthBiasPct: 10,
      speculativeLeverage: 2.5,
      interestRateShockBps: 450,
      fxDebtSharePct: 3,
      macroprudentialLtvCapPct: 76,
      fireSaleSensitivity: 0.62,
      lenderOfLastResortPct: 88,
      triggerQuarter: 8,
    },
  },
  {
    id: "mc_chn21",
    profileId: "chn_2021",
    country: "Tiongkok",
    period: "2015–2024",
    episodeTitle: "Deleveraging Properti Terkendali",
    riskLabel: "Rapuh",
    keyLessonId: "Pengendalian leverage dini menekan risiko gagal bayar sistemik akut namun tetap menurunkan pertumbuhan kredit jangka menengah.",
    histDrawdownPct: 29.0,
    histPeakNplPct: 6.8,
    histFxExposurePct: 12,
    suggestedParams: {
      creditGrowthBiasPct: 15,
      speculativeLeverage: 3.0,
      interestRateShockBps: 200,
      fxDebtSharePct: 12,
      macroprudentialLtvCapPct: 78,
      fireSaleSensitivity: 0.58,
      lenderOfLastResortPct: 60,
      triggerQuarter: 11,
    },
  },
];

export function loadSavedMinskyScenarios(): SavedMinskyScenario[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_MINSKY_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.slice(0, MAX_SAVED_SCENARIOS) : [];
  } catch {
    return [];
  }
}

export function saveMinskyScenario(
  name: string,
  profile: MinskyProfile,
  params: MinskyParams,
  outcome: MinskySimulationOutcome
): SavedMinskyScenario[] {
  const existing = loadSavedMinskyScenarios();
  const cleanName =
    name.trim() || `${profile.shortLabel} · LTV ${Math.round(params.macroprudentialLtvCapPct)}%`;
  const entry: SavedMinskyScenario = {
    id: `mk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: cleanName.slice(0, 48),
    createdAt: new Date().toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }),
    profileId: profile.id,
    countryLabel: profile.shortLabel,
    peakBubblePct: outcome.peakBubblePct,
    maxDrawdownPct: outcome.maxDrawdownPct,
    peakNplPct: outcome.peakNplPct,
    minskyQuarter: outcome.minskyQuarter,
    riskLabel: outcome.riskLabel,
    params: { ...params },
  };
  const next = [entry, ...existing].slice(0, MAX_SAVED_SCENARIOS);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_MINSKY_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }
  return next;
}

export function deleteMinskyScenario(id: string): SavedMinskyScenario[] {
  const next = loadSavedMinskyScenarios().filter((s) => s.id !== id);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_MINSKY_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }
  return next;
}

export function clearMinskyScenarios(): SavedMinskyScenario[] {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(STORAGE_MINSKY_KEY);
    } catch {
      // ignore
    }
  }
  return [];
}
