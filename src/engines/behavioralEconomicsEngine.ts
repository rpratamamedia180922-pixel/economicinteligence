/**
 * Behavioral Economics & Cognitive Bias Engine
 * Pure TypeScript solver for:
 * - Prospect Theory value & probability weighting functions (Kahneman & Tversky, 1979/1992)
 * - Quasi-Hyperbolic (beta-delta) vs Exponential Discounting & Preference Reversal (Laibson, 1997)
 * - Retirement Savings Auto-Enrollment & Save More Tomorrow projection (Indonesia JHT/DPLK vs US 401k)
 * - 6 Interactive Bias Experiments grounded in Indonesian policy & global benchmarks
 * - Active-theory contextual mapper linking JEL codes/domains to behavioral critiques
 */

import { EconomicTheoryEntry } from "../lib/economicTheoriesTypes";

export type BehavioralTabId = "prospect" | "time" | "experiments" | "profile";

export interface ProspectParams {
  /** Concavity exponent for gains (typical ~0.88) */
  alpha: number;
  /** Convexity exponent for losses (typical ~0.88) */
  beta: number;
  /** Loss aversion coefficient lambda (typical ~2.25) */
  lambda: number;
  /** Probability weighting curvature gamma (typical ~0.65) */
  gamma: number;
}

export const DEFAULT_PROSPECT_PARAMS: ProspectParams = {
  alpha: 0.88,
  beta: 0.88,
  lambda: 2.25,
  gamma: 0.65,
};

/** Kahneman-Tversky S-shaped subjective value function v(x) */
export function prospectValue(x: number, params: ProspectParams): number {
  if (x >= 0) {
    return Math.pow(x, Math.max(0.2, params.alpha));
  }
  return -params.lambda * Math.pow(-x, Math.max(0.2, params.beta));
}

/** Kahneman-Tversky (1992) probability weighting function w(p) */
export function prospectWeight(p: number, gamma: number): number {
  const clamped = Math.max(0, Math.min(1, p));
  if (clamped <= 0) return 0;
  if (clamped >= 1) return 1;
  const g = Math.max(0.25, Math.min(1.5, gamma));
  const pg = Math.pow(clamped, g);
  const qg = Math.pow(1 - clamped, g);
  return pg / Math.pow(pg + qg, 1 / g);
}

/** Build a symmetrical prospect value curve comparing linear EU vs subjective PT value */
export function buildProspectValueSeries(params: ProspectParams): {
  xValues: number[];
  subjectiveValues: number[];
  rationalValues: number[];
  lossAversionRatioAt100: number;
} {
  const xValues: number[] = [];
  for (let x = -100; x <= 100; x += 10) xValues.push(x);

  const scale = 100 / Math.max(1e-6, prospectValue(100, params));
  const subjectiveValues = xValues.map((x) =>
    Number((prospectValue(x, params) * scale).toFixed(2))
  );
  const rationalValues = xValues.map((x) => x);

  const gain100 = Math.max(1e-6, prospectValue(100, params));
  const loss100 = Math.abs(prospectValue(-100, params));

  return {
    xValues,
    subjectiveValues,
    rationalValues,
    lossAversionRatioAt100: Number((loss100 / gain100).toFixed(2)),
  };
}

/** Build probability weighting curve w(p) vs rational diagonal p */
export function buildProbabilityWeightSeries(gamma: number): {
  probs: number[];
  weighted: number[];
  rational: number[];
  overweightAt10Pct: number;
  underweightAt90Pct: number;
} {
  const probs = Array.from({ length: 21 }, (_, i) => Number((i * 0.05).toFixed(2)));
  const weighted = probs.map((p) => Number(prospectWeight(p, gamma).toFixed(3)));
  return {
    probs,
    weighted,
    rational: probs,
    overweightAt10Pct: Number((prospectWeight(0.1, gamma) - 0.1).toFixed(3)),
    underweightAt90Pct: Number((prospectWeight(0.9, gamma) - 0.9).toFixed(3)),
  };
}

/** Evaluate a classic lottery (prob p to win gain, else lose loss) under EV vs PT */
export function evaluateGamble(
  gainAmount: number,
  lossAmount: number,
  winProb: number,
  params: ProspectParams
): {
  expectedValue: number;
  subjectiveNet: number;
  effectiveWinWeight: number;
  wouldAcceptRational: boolean;
  wouldAcceptBehavioral: boolean;
} {
  const p = Math.max(0, Math.min(1, winProb));
  const expectedValue = p * gainAmount - (1 - p) * lossAmount;
  const wWin = prospectWeight(p, params.gamma);
  const wLoss = prospectWeight(1 - p, params.gamma);
  const subjectiveNet =
    wWin * prospectValue(gainAmount, params) +
    wLoss * prospectValue(-lossAmount, params);

  return {
    expectedValue: Number(expectedValue.toFixed(2)),
    subjectiveNet: Number(subjectiveNet.toFixed(2)),
    effectiveWinWeight: Number(wWin.toFixed(3)),
    wouldAcceptRational: expectedValue > 0,
    wouldAcceptBehavioral: subjectiveNet > 0,
  };
}

export interface DiscountParams {
  /** Present bias beta in [0.4, 1.0]. 1.0 = rational exponential */
  beta: number;
  /** Standard long-run patience delta in [0.7, 0.99] */
  delta: number;
  /** Reward today / smaller-sooner (million IDR) */
  smallerSooner: number;
  /** Reward after 1 period / larger-later (million IDR) */
  largerLater: number;
}

export const DEFAULT_DISCOUNT_PARAMS: DiscountParams = {
  beta: 0.72,
  delta: 0.92,
  smallerSooner: 10,
  largerLater: 13,
};

/** Discount factor at horizon k periods ahead */
export function discountFactorAt(k: number, beta: number, delta: number): number {
  if (k <= 0) return 1;
  return beta * Math.pow(delta, k);
}

/** Compute exponential vs quasi-hyperbolic discount curves + Preference Reversal detection */
export function analyzeTimeInconsistency(params: DiscountParams): {
  periods: number[];
  rationalFactors: number[];
  hyperbolicFactors: number[];
  valueSSToday: number;
  valueLLToday: number;
  prefersSSToday: boolean;
  valueSSInFuture: number;
  valueLLInFuture: number;
  prefersLLInFuture: boolean;
  hasPreferenceReversal: boolean;
  savingsProjection: Array<{ year: number; optIn: number; autoEnroll: number; smartEscalation: number }>;
} {
  const periods = Array.from({ length: 13 }, (_, k) => k);
  const rationalFactors = periods.map((k) => Number(Math.pow(params.delta, k).toFixed(3)));
  const hyperbolicFactors = periods.map((k) =>
    Number(discountFactorAt(k, params.beta, params.delta).toFixed(3))
  );

  // Evaluating SS at k=0 vs LL at k=1 (today)
  const valueSSToday = params.smallerSooner;
  const valueLLToday = params.largerLater * discountFactorAt(1, params.beta, params.delta);
  const prefersSSToday = valueSSToday > valueLLToday;

  // Evaluating SS at k=4 vs LL at k=5 (planned from today)
  const valueSSInFuture = params.smallerSooner * discountFactorAt(4, params.beta, params.delta);
  const valueLLInFuture = params.largerLater * discountFactorAt(5, params.beta, params.delta);
  const prefersLLInFuture = valueLLInFuture >= valueSSInFuture;

  const hasPreferenceReversal = prefersSSToday && prefersLLInFuture;

  // 10-year retirement savings projection (million IDR) for monthly income 8jt
  // Opt-in (~25% participation * 5% saving), Auto-enroll (85% * 5%), Save More Tomorrow (85% * escalating +1%/yr to 12%)
  const savingsProjection: Array<{
    year: number;
    optIn: number;
    autoEnroll: number;
    smartEscalation: number;
  }> = [];
  let optInBal = 0;
  let autoBal = 0;
  let smartBal = 0;
  const annualIncome = 96; // 8 jt/bulan = 96 jt/tahun
  const annualReturn = 0.065; // ~SBN/DPLK benchmark

  for (let yr = 1; yr <= 10; yr++) {
    const optInRate = 0.03 * Math.max(0.4, params.beta); // present bias drags manual saving
    const autoRate = 0.05;
    const smartRate = Math.min(0.12, 0.05 + (yr - 1) * 0.01);

    optInBal = (optInBal + annualIncome * optInRate) * (1 + annualReturn);
    autoBal = (autoBal + annualIncome * autoRate) * (1 + annualReturn);
    smartBal = (smartBal + annualIncome * smartRate) * (1 + annualReturn);

    savingsProjection.push({
      year: yr,
      optIn: Number(optInBal.toFixed(1)),
      autoEnroll: Number(autoBal.toFixed(1)),
      smartEscalation: Number(smartBal.toFixed(1)),
    });
  }

  return {
    periods,
    rationalFactors,
    hyperbolicFactors,
    valueSSToday: Number(valueSSToday.toFixed(2)),
    valueLLToday: Number(valueLLToday.toFixed(2)),
    prefersSSToday,
    valueSSInFuture: Number(valueSSInFuture.toFixed(2)),
    valueLLInFuture: Number(valueLLInFuture.toFixed(2)),
    prefersLLInFuture,
    hasPreferenceReversal,
    savingsProjection,
  };
}

export interface BiasExperimentChoice {
  id: string;
  label: string;
  detail: string;
  isBiasedChoice: boolean;
  archetypeTag: string;
}

export interface BiasExperiment {
  id: string;
  biasName: string;
  economist: string;
  year: number;
  prompt: string;
  choices: [BiasExperimentChoice, BiasExperimentChoice];
  revealHeadline: string;
  indonesiaContext: string;
  globalBenchmark: string;
  nudgeRemedy: string;
  relatedJelPrefixes: string[];
  recommendedTab: BehavioralTabId;
}

export const BIAS_EXPERIMENTS: BiasExperiment[] = [
  {
    id: "loss_aversion_bbm",
    biasName: "Loss Aversion & Framing",
    economist: "Daniel Kahneman & Amos Tversky",
    year: 1979,
    prompt:
      "Pemerintah merancang transisi energi. Dua kebijakan berikut memiliki nilai anggaran & manfaat bersih yang identik per keluarga. Mana yang cenderung lebih Anda terima?",
    choices: [
      {
        id: "loss_frame",
        label: "Hapus subsidi BBM (−Rp300 rb/bln), ganti kompensasi pajak akhir tahun",
        detail: "Terasa seperti kehilangan tunai langsung sekarang.",
        isBiasedChoice: false,
        archetypeTag: "Tahan Loss Frame",
      },
      {
        id: "gain_frame",
        label: "Pertahankan harga diskon terbatas + beri bonus hemat energi Rp300 rb/bln",
        detail: "Dibingkai sebagai tambahan keuntungan, meski hasil bersihnya sama.",
        isBiasedChoice: true,
        archetypeTag: "Rentan Loss Aversion",
      },
    ],
    revealHeadline: "Rasa sakit kehilangan ~2,25× lebih kuat daripada kebahagiaan mendapat untung setara.",
    indonesiaContext:
      "Di Indonesia, reformasi subsidi BBM kerap memicu resistensi sosial tajam dibandingkan pengalihan menuju BLT/subsidi langsung yang dibingkai sebagai tambahan pendapatan keluarga miskin.",
    globalBenchmark:
      "Eksperimen Kahneman & Tversky (1979) serta studi pajak karbon di Kanada/Swedia menunjukkan pengembalian dividen tunai berkala (climate rebate) menaikkan dukungan publik secara signifikan.",
    nudgeRemedy:
      "Bingkai kebijakan fiskal dengan dividen langsung sebelum kenaikan tarif berlaku (pre-distributed rebate) dan komunikasi transparansi alokasi.",
    relatedJelPrefixes: ["H", "Q", "E"],
    recommendedTab: "prospect",
  },
  {
    id: "present_bias_dplk",
    biasName: "Present Bias (Bias Waktu Kini)",
    economist: "David Laibson & Richard Thaler",
    year: 1997,
    prompt:
      "Anda menerima bonus Rp10 juta. Pilih opsi pencairan yang paling mencerminkan naluri pertama Anda:",
    choices: [
      {
        id: "today",
        label: "Ambil Rp10 juta hari ini",
        detail: "Langsung bisa digunakan untuk kebutuhan dan konsumsi segera.",
        isBiasedChoice: true,
        archetypeTag: "Bias Waktu Kini (β < 1)",
      },
      {
        id: "later",
        label: "Tunggu 12 bulan untuk Rp12,8 juta (bunga riil tinggi)",
        detail: "Keputusan sabar yang memaksimalkan kekayaan bersih.",
        isBiasedChoice: false,
        archetypeTag: "Konsisten Antar-Waktu",
      },
    ],
    revealHeadline: "Individu hiperbolik sering memilih hadiah cepat hari ini, namun bersedia menunggu jika jedanya terjadi tahun depan.",
    indonesiaContext:
      "Literasi & inklusi dana pensiun sukarela (DPLK) di Indonesia masih rendah dibanding tingkat konsumsi jangka pendek, sehingga pencairan dini JHT kerap terjadi saat masih usia produktif.",
    globalBenchmark:
      "Program Save More Tomorrow (Thaler & Benartzi, 2004) di AS menaikkan rasio tabungan peserta dari ~3,5% menjadi ~13,6% dalam 40 bulan hanya dengan komitmen kenaikan otomatis saat gaji naik.",
    nudgeRemedy:
      "Terapkan mekanisme autodebit eskalasi otomatis dari kenaikan gaji tahunan, sehingga pekerja tidak merasakan penurunan take-home pay.",
    relatedJelPrefixes: ["D", "G", "J"],
    recommendedTab: "time",
  },
  {
    id: "status_quo_default",
    biasName: "Status Quo & Default Nudge",
    economist: "William Samuelson & Richard Zeckhauser",
    year: 1988,
    prompt:
      "Anda membuka rekening bank digital baru. Pilihan pendaftaran asuransi mikro kesehatan Rp25 rb/bln yang paling sering Anda biarkan tanpa diubah adalah:",
    choices: [
      {
        id: "opt_in",
        label: "Biarkan tidak centang (Opt-In) meski perlindungan bermanfaat",
        detail: "Mengikuti pilihan bawaan sistem agar tidak perlu mengambil keputusan ekstra.",
        isBiasedChoice: true,
        archetypeTag: "Ikut Default (Status Quo)",
      },
      {
        id: "active_choice",
        label: "Selalu baca detail manfaat & pilih aktif sesuai risiko pribadi",
        detail: "Mengabaikan setelan bawaan demi optimalisasi biaya-manfaat.",
        isBiasedChoice: false,
        archetypeTag: "Pilihan Aktif Rasional",
      },
    ],
    revealHeadline: "Lebih dari 65% konsumen mempertahankan pilihan bawaan (default) karena biaya kognitif mengevaluasi ulang.",
    indonesiaContext:
      "Perluasan kepesertaan BPJS Kesehatan, QRIS UMKM, dan asuransi mikro pertanian di Indonesia sangat dipengaruhi kemudahan pendaftaran bawaan dibanding formulir sukarela yang rumit.",
    globalBenchmark:
      "Studi Johnson & Goldstein (2003) menunjukkan negara Eropa dengan kebijakan default opt-out memiliki partisipasi donor organ >85% dibanding <25% di negara opt-in.",
    nudgeRemedy:
      "Gunakan arsitektur pilihan active choice atau opt-out transparan dengan tombol keluar satu klik agar kebebasan konsumen tetap terjaga.",
    relatedJelPrefixes: ["I", "K", "D"],
    recommendedTab: "experiments",
  },
  {
    id: "anchoring_property",
    biasName: "Anchoring Effect (Efek Jangkar)",
    economist: "Amos Tversky & Daniel Kahneman",
    year: 1974,
    prompt:
      "Sebuah ruko UMKM memiliki harga wajar estimasi Rp1,2 miliar. Penjual pertama kali memasang banderol Rp1,9 miliar sebelum 'diskon spesial' menjadi Rp1,45 miliar. Bagaimana reaksi spontan Anda?",
    choices: [
      {
        id: "anchored",
        label: "Rp1,45 miliar terasa seperti diskon besar Rp450 juta",
        detail: "Penilaian harga ditarik oleh angka pembuka Rp1,9 miliar.",
        isBiasedChoice: true,
        archetypeTag: "Terpengaruh Jangkar",
      },
      {
        id: "fundamental",
        label: "Tetap tolak karena di atas nilai arus kas & NJOP Rp1,2 miliar",
        detail: "Mengabaikan harga coret dan fokus pada valuasi fundamental.",
        isBiasedChoice: false,
        archetypeTag: "Valuasi Fundamental",
      },
    ],
    revealHeadline: "Angka pertama yang dilihat (bahkan jika acak) secara sistematis menarik estimasi nilai akhir manusia.",
    indonesiaContext:
      "Praktik harga coret e-commerce Harbolnas, negosiasi upah minimum provinsi (UMP), dan patokan harga pasar properti RI memanfaatkan jangkar awal untuk memengaruhi kesepakatan.",
    globalBenchmark:
      "Eksperimen Ariely, Loewenstein & Prelec (2003) membuktikan dua digit terakhir nomor jaminan sosial (SSN) secara nyata mengubah harga lelang barang konsumen.",
    nudgeRemedy:
      "Wajibkan pengungkapan harga historis 30 hari terakhir (regulasi transparansi ritel Uni Eropa) serta gunakan data transaksi pembanding objektif sebelum negosiasi.",
    relatedJelPrefixes: ["L", "C", "G"],
    recommendedTab: "experiments",
  },
  {
    id: "mental_accounting_thr",
    biasName: "Mental Accounting",
    economist: "Richard H. Thaler",
    year: 1985,
    prompt:
      "Secara matematis uang bersifat fungible (nilainya sama dari mana pun sumbernya). Jika Anda mendapat Rp2 juta ekstra dari THR/bansos tak terduga, mana yang lebih mungkin terjadi?",
    choices: [
      {
        id: "windfall_spend",
        label: "Lebih rela membelanjakannya untuk rekreasi atau barang tersier",
        detail: "Memisahkan 'uang kaget' ke kantong mental yang berbeda dari gaji pokok.",
        isBiasedChoice: true,
        archetypeTag: "Mental Accounting Aktif",
      },
      {
        id: "fungible_treat",
        label: "Alokasikan persis sama seperti gaji reguler (tabung/cicilan dulu)",
        detail: "Memperlakukan seluruh kekayaan dalam satu anggaran terpadu.",
        isBiasedChoice: false,
        archetypeTag: "Fungibilitas Rasional",
      },
    ],
    revealHeadline: "Manusia mengelompokkan uang ke dalam 'amplop mental' berbeda sehingga mengubah kecenderungan konsumsi marjinal (MPC).",
    indonesiaContext:
      "Studi penyaluran bansos PKH/BPNT non-tunai (e-voucher pangan/pendidikan) di Indonesia menunjukkan efek pelabelan mendorong belanja gizi & sekolah lebih tinggi dibanding uang tunai bebas.",
    globalBenchmark:
      "Survei konsumsi tax rebate AS (Johnson et al., 2006) dan penelitian HANK modern membuktikan MPC dari transfer berlabel jauh lebih besar pada rumah tangga likuiditas rendah.",
    nudgeRemedy:
      "Manfaatkan pelabelan positif (labeled savings pockets) di aplikasi perbankan digital untuk dana pendidikan, kesehatan, dan darurat.",
    relatedJelPrefixes: ["E", "F", "H"],
    recommendedTab: "experiments",
  },
  {
    id: "endowment_umkm",
    biasName: "Endowment Effect (WTA vs WTP)",
    economist: "Richard Thaler & Jack Knetsch",
    year: 1990,
    prompt:
      "Anda memiliki sebidang tanah usaha / saham blue-chip yang sudah Anda pegang 5 tahun. Harga pasarnya hari ini Rp100 juta. Berapa batas harga jual minimum (WTA) yang biasanya Anda minta?",
    choices: [
      {
        id: "high_wta",
        label: "Minimal Rp125–150 juta karena sudah merasa 'memiliki'",
        detail: "Harga lepas (WTA) jauh melampaui kesediaan membeli ulang (WTP).",
        isBiasedChoice: true,
        archetypeTag: "Endowment Effect Kuat",
      },
      {
        id: "market_val",
        label: "Sekitar Rp100 juta sesuai harga pasar & alternatif investasi",
        detail: "WTA mendekati WTP tanpa bias kepemilikan.",
        isBiasedChoice: false,
        archetypeTag: "Netral Kepemilikan",
      },
    ],
    revealHeadline: "Begitu seseorang memiliki aset, nilai jual minimumnya (WTA) rata-rata 1,8×–2,5× lebih tinggi dari harga belinya (WTP).",
    indonesiaContext:
      "Dalam pembebasan lahan infrastruktur strategis (jalan tol/IKN) maupun konsolidasi merger UMKM di Indonesia, kesenjangan valuasi pemilik lama dan pasar kerap memperpanjang negosiasi.",
    globalBenchmark:
      "Eksperimen cangkir kopi Cornell (Kahneman, Knetsch & Thaler, 1990) menemukan pemilik cangkir meminta rata-rata $7,12 sementara calon pembeli hanya menawar $2,87.",
    nudgeRemedy:
      "Gunakan penilai independen (KJPP) dan bingkai keputusan dengan pertanyaan: 'Jika Anda memegang uang tunai hari ini, apakah Anda masih akan membeli aset yang sama pada harga ini?'",
    relatedJelPrefixes: ["L", "O", "R"],
    recommendedTab: "experiments",
  },
];

export interface BehavioralContextualInsight {
  headline: string;
  critique: string;
  recommendedExperimentId: string;
  recommendedTab: BehavioralTabId;
}

/** Map any active theory in the 2,000-theory catalog to its closest behavioral economics link */
export function getBehavioralContextForTheory(
  theory: EconomicTheoryEntry
): BehavioralContextualInsight {
  const jel = (theory.jelCode || "").toUpperCase();
  const title = `${theory.titleId} ${theory.titleEn}`.toLowerCase();

  if (title.includes("phillips") || title.includes("inflasi") || jel.startsWith("E3")) {
    return {
      headline: "Ekspektasi Inflasi & Efek Jangkar (Anchoring)",
      critique:
        "Model standar mengasumsikan ekspektasi rasional sempurna. Di dunia nyata, rumah tangga membentuk ekspektasi inflasi dari harga bahan pokok yang sering dibeli (availability bias) dan harga jangkar.",
      recommendedExperimentId: "anchoring_property",
      recommendedTab: "experiments",
    };
  }
  if (title.includes("taylor") || title.includes("is–lm") || title.includes("is-lm") || jel.startsWith("E5")) {
    return {
      headline: "Mental Accounting & Transmisi Kebijakan Moneter",
      critique:
        "Dampak suku bunga dan stimulus fiskal bergantung pada 'amplop mental' penerima dana. Transfer berlabel (bansos/THR) memiliki MPC berbeda dari potongan pajak umum.",
      recommendedExperimentId: "mental_accounting_thr",
      recommendedTab: "experiments",
    };
  }
  if (title.includes("solow") || title.includes("pertumbuhan") || jel.startsWith("O")) {
    return {
      headline: "Bias Waktu Kini & Akumulasi Tabungan Nasional",
      critique:
        "Tingkat tabungan (s) pada model Solow tidak konstan secara alami. Present bias (β < 1) menekan tabungan sukarela; arsitektur auto-enrollment pensiun dapat mengangkat steady-state kapital.",
      recommendedExperimentId: "present_bias_dplk",
      recommendedTab: "time",
    };
  }
  if (title.includes("nash") || title.includes("game") || title.includes("cournot") || title.includes("bertrand") || jel.startsWith("C7")) {
    return {
      headline: "Keadilan, Loss Aversion & Rasionalitas Terbatas",
      critique:
        "Pada permainan strategis nyata (Ultimatum/Oligopoli), pelaku kerap menolak kesepakatan menguntungkan demi menghukum ketidakadilan atau mempertahankan pangsa akibat loss aversion.",
      recommendedExperimentId: "loss_aversion_bbm",
      recommendedTab: "prospect",
    };
  }
  if (jel.startsWith("G") || title.includes("capm") || title.includes("portofolio") || title.includes("markowitz")) {
    return {
      headline: "Prospect Theory & Tekanan Jual Aset Keuangan",
      critique:
        "CAPM dan teori portofolio mengasumsikan investor menghindari varians secara simetris. Teori Prospek membuktikan investor lebih takut rugi (λ≈2,25) dan cenderung terlalu lama menahan saham merugi (disposition effect).",
      recommendedExperimentId: "endowment_umkm",
      recommendedTab: "prospect",
    };
  }
  if (jel.startsWith("H") || jel.startsWith("Q") || title.includes("pajak") || title.includes("fiskal")) {
    return {
      headline: "Pembingkaian Kebijakan Fiskal & Loss Aversion",
      critique:
        "Subsidi dan pajak energi dengan dampak anggaran identik memicu reaksi politik sangat berbeda tergantung apakah dibingkai sebagai pengurangan manfaat (loss) atau bonus penghematan (gain).",
      recommendedExperimentId: "loss_aversion_bbm",
      recommendedTab: "prospect",
    };
  }

  return {
    headline: "Asumsi Agen Rasional vs Perilaku Empiris",
    critique: `Teori ${theory.titleId} menggunakan asumsi optimisasi rasional. Uji bagaimana loss aversion, pembingkaian (framing), dan bias waktu kini memodifikasi prediksinya dalam kebijakan nyata Indonesia.`,
    recommendedExperimentId: "status_quo_default",
    recommendedTab: "experiments",
  };
}

export interface BehavioralProfileStorage {
  completedChoices: Record<string, string>; // experimentId -> choiceId
  prospectParams: ProspectParams;
  discountParams: DiscountParams;
  updatedAt: string;
}

export const BEHAVIORAL_STORAGE_KEY = "ei_behavioral_lab_profile_v1";

export function loadBehavioralProfile(): BehavioralProfileStorage {
  if (typeof window === "undefined") {
    return {
      completedChoices: {},
      prospectParams: { ...DEFAULT_PROSPECT_PARAMS },
      discountParams: { ...DEFAULT_DISCOUNT_PARAMS },
      updatedAt: new Date().toISOString(),
    };
  }
  try {
    const raw = window.localStorage.getItem(BEHAVIORAL_STORAGE_KEY);
    if (!raw) throw new Error("empty");
    const parsed = JSON.parse(raw) as Partial<BehavioralProfileStorage>;
    return {
      completedChoices: parsed.completedChoices ?? {},
      prospectParams: { ...DEFAULT_PROSPECT_PARAMS, ...(parsed.prospectParams ?? {}) },
      discountParams: { ...DEFAULT_DISCOUNT_PARAMS, ...(parsed.discountParams ?? {}) },
      updatedAt: parsed.updatedAt ?? new Date().toISOString(),
    };
  } catch {
    return {
      completedChoices: {},
      prospectParams: { ...DEFAULT_PROSPECT_PARAMS },
      discountParams: { ...DEFAULT_DISCOUNT_PARAMS },
      updatedAt: new Date().toISOString(),
    };
  }
}

export function saveBehavioralProfile(profile: BehavioralProfileStorage): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      BEHAVIORAL_STORAGE_KEY,
      JSON.stringify({ ...profile, updatedAt: new Date().toISOString() })
    );
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function computeProfileSummary(completedChoices: Record<string, string>): {
  completedCount: number;
  totalCount: number;
  biasedCount: number;
  rationalCount: number;
  biasRatePct: number;
  classification: string;
} {
  const totalCount = BIAS_EXPERIMENTS.length;
  let completedCount = 0;
  let biasedCount = 0;
  let rationalCount = 0;

  for (const exp of BIAS_EXPERIMENTS) {
    const chosenId = completedChoices[exp.id];
    if (!chosenId) continue;
    completedCount++;
    const choice = exp.choices.find((c) => c.id === chosenId);
    if (choice?.isBiasedChoice) biasedCount++;
    else rationalCount++;
  }

  const biasRatePct =
    completedCount > 0 ? Math.round((biasedCount / completedCount) * 100) : 0;

  let classification = "Belum Ada Data";
  if (completedCount > 0) {
    if (biasRatePct >= 67) classification = "Sangat Intuitif (Sistem 1 Dominan)";
    else if (biasRatePct >= 34) classification = "Hibrida Realistis (Bounded Rational)";
    else classification = "Sangat Analitis (Sistem 2 Dominan)";
  }

  return {
    completedCount,
    totalCount,
    biasedCount,
    rationalCount,
    biasRatePct,
    classification,
  };
}
