export interface PaymentCbdcParams {
  cbdcHoldingCap: number; // 1 - 50 Juta Rp batas kepemilikan dompet CBDC ritel (50 = nyaris tanpa batas)
  cbdcTieredRate: number; // 0.0 - 4.0 % suku bunga CBDC tingkat atas
  instantRailAdoption: number; // 15 - 96 % adopsi rel pembayaran instan (QRIS/BI-FAST/Pix)
  merchantMdrFee: number; // 0.0 - 2.5 % tarif MDR / biaya transaksi pedagang ritel
  cbLiquidityRecycling: number; // 0 - 100 % daur ulang likuiditas bank sentral ke bank komersial
  bankingStressShock: number; // 0 - 80 % tekanan kepercayaan perbankan / risiko run digital
  offlineResilience: number; // 10 - 95 poin kapasitas CBDC luring (offline) & wilayah 3T
  interoperabilityScore: number; // 20 - 95 poin interoperabilitas antardompet & lintas batas
  privacyAuditBalance: number; // 20 - 95 poin keseimbangan privasi mikro & kepatuhan AML
  bankCasaRate: number; // 0.5 - 5.0 % imbal hasil tabungan/giro perbankan (CASA)
}

export type PaymentLiquidityStatus =
  | "Ekosistem Digital Berimbang & Inklusif"
  | "Likuiditas Dijaga Daur Ulang BI"
  | "Transisi Pembayaran Digital Bertahap"
  | "Disintermediasi & Pengetatan Kredit";

export interface PaymentChannelBreakdown {
  channelId: "instant_rail" | "cbdc_retail" | "card_wire" | "physical_cash";
  label: string;
  examples: string;
  sharePct: number;
  avgFeePct: number;
  settlementTime: string;
  msmeReachIdx: number;
}

export interface PaymentTimelinePoint {
  quarter: number;
  label: string;
  depositShiftPct: number;
  uncappedStressShiftPct: number;
  creditCapacityIdx: number;
  uncappedStressCreditIdx: number;
  digitalVelocityIdx: number;
}

export interface PaymentCbdcResult {
  transactionSavingsPctGdp: number;
  depositShiftToCbdcPct: number;
  bankCreditCapacityIdx: number;
  bankFundingSpreadBps: number;
  msmeFormalizationPct: number;
  digitalVelocityIdx: number;
  inclusionScore: number;
  liquidityStatus: PaymentLiquidityStatus;
  channels: PaymentChannelBreakdown[];
  timeline: PaymentTimelinePoint[];
  policySummary: string;
}

export interface PaymentCaseStudy {
  id: string;
  shortLabel: string;
  episode: string;
  categoryTag: string;
  period: string;
  contextSummary: string;
  structuralLesson: string;
  defaultParams: PaymentCbdcParams;
}

export interface PaymentPreset {
  id: string;
  label: string;
  description: string;
  params: PaymentCbdcParams;
}

export interface SavedPaymentScenario {
  id: string;
  name: string;
  caseId: string;
  caseLabel: string;
  params: PaymentCbdcParams;
  transactionSavingsPctGdp: number;
  depositShiftToCbdcPct: number;
  bankCreditCapacityIdx: number;
  msmeFormalizationPct: number;
  liquidityStatus: PaymentLiquidityStatus;
  createdAt: string;
}

export interface CapRecyclingSweepPoint {
  cbdcHoldingCap: number;
  depositShiftPct: number;
  creditLowRecycleIdx: number;
  creditHighRecycleIdx: number;
}

export interface RateSpreadSweepPoint {
  cbdcTieredRate: number;
  depositShiftPct: number;
  bankFundingSpreadBps: number;
  bankCreditCapacityIdx: number;
}

export interface InstantRailMdrSweepPoint {
  instantRailAdoption: number;
  savingsLowMdrPctGdp: number;
  savingsHighMdrPctGdp: number;
  msmeLowMdrPct: number;
  msmeHighMdrPct: number;
}

const STORAGE_PAYMENT_KEY = "ei_payment_cbdc_scenarios_v1";

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export const DEFAULT_PAYMENT_PARAMS: PaymentCbdcParams = {
  cbdcHoldingCap: 10,
  cbdcTieredRate: 0.25,
  instantRailAdoption: 68,
  merchantMdrFee: 0.4,
  cbLiquidityRecycling: 72,
  bankingStressShock: 12,
  offlineResilience: 58,
  interoperabilityScore: 76,
  privacyAuditBalance: 66,
  bankCasaRate: 2.0,
};

export const PAYMENT_PRESETS: PaymentPreset[] = [
  {
    id: "garuda_tiered_cap",
    label: "Desain Garuda Berimbang (Cap + Tiering)",
    description:
      "Batas kepemilikan CBDC ritel moderat (Rp 10 Juta), bunga nol untuk saldo besar, dan interoperabilitas penuh dengan QRIS/BI-FAST.",
    params: { ...DEFAULT_PAYMENT_PARAMS },
  },
  {
    id: "uncapped_remunerated_cbdc",
    label: "CBDC Tanpa Batas & Berbunga Tinggi",
    description:
      "Dompet CBDC ritel berkapasitas 50 Juta dengan bunga 3.5% tanpa daur ulang likuiditas memicu disintermediasi tabungan bank.",
    params: {
      cbdcHoldingCap: 48,
      cbdcTieredRate: 3.5,
      instantRailAdoption: 74,
      merchantMdrFee: 0.3,
      cbLiquidityRecycling: 15,
      bankingStressShock: 22,
      offlineResilience: 64,
      interoperabilityScore: 82,
      privacyAuditBalance: 62,
      bankCasaRate: 1.8,
    },
  },
  {
    id: "instant_rail_surge",
    label: "Dominasi Rel Instan (QRIS / Pix / UPI)",
    description:
      "Adopsi pembayaran instan menembus 90% dengan MDR rendah (0.1%) tanpa perlu mengalihkan simpanan deposito dari perbankan.",
    params: {
      cbdcHoldingCap: 4,
      cbdcTieredRate: 0.0,
      instantRailAdoption: 92,
      merchantMdrFee: 0.1,
      cbLiquidityRecycling: 80,
      bankingStressShock: 8,
      offlineResilience: 72,
      interoperabilityScore: 90,
      privacyAuditBalance: 74,
      bankCasaRate: 2.2,
    },
  },
  {
    id: "digital_bank_walk_stress",
    label: "Stres Perbankan & Pelarian Digital",
    description:
      "Guncangan kepercayaan bank 68% di tengah batas CBDC longgar memicu konversi cepat deposito bank ke uang digital bank sentral.",
    params: {
      cbdcHoldingCap: 42,
      cbdcTieredRate: 2.2,
      instantRailAdoption: 70,
      merchantMdrFee: 0.5,
      cbLiquidityRecycling: 25,
      bankingStressShock: 68,
      offlineResilience: 55,
      interoperabilityScore: 78,
      privacyAuditBalance: 58,
      bankCasaRate: 1.6,
    },
  },
];

export const PAYMENT_CASE_STUDIES: PaymentCaseStudy[] = [
  {
    id: "idn_qris_garuda",
    shortLabel: "RI QRIS & Garuda",
    episode: "Indonesia — QRIS, BI-FAST & Proyek Garuda (Rupiah Digital)",
    categoryTag: "Studi Kasus Indonesia",
    period: "2019–2025",
    contextSummary:
      "QRIS dan BI-FAST menyatukan jutaan UMKM dengan tarif MDR 0%–0.7%, sementara arsitektur Proyek Garuda merancang Rupiah Digital berjenjang untuk menjaga stabilitas likuiditas bank.",
    structuralLesson:
      "Pembayaran instan berbasis bank telah meraih inklusi luas; CBDC ritel paling bernilai jika menyasar ketahanan luring wilayah 3T dan setelmen lintas batas.",
    defaultParams: { ...DEFAULT_PAYMENT_PARAMS },
  },
  {
    id: "bra_pix_drex",
    shortLabel: "Brasil Pix & Drex",
    episode: "Brasil — Ekosistem Pembayaran Instan Pix & Real Digital (Drex)",
    categoryTag: "Benchmark Global",
    period: "2020–2025",
    contextSummary:
      "Pix dioperasikan langsung oleh Banco Central tanpa biaya bagi individu dan berbiaya sangat rendah bagi toko, menggeser uang tunai sekaligus memperluas jejak kredit digital.",
    structuralLesson:
      "Rel pembayaran instan publik yang terbuka bagi seluruh bank dan fintech mempercepat formalisasi ekonomi tanpa mengganggu peran bank sebagai penyalur kredit.",
    defaultParams: {
      cbdcHoldingCap: 8,
      cbdcTieredRate: 0.0,
      instantRailAdoption: 91,
      merchantMdrFee: 0.2,
      cbLiquidityRecycling: 78,
      bankingStressShock: 10,
      offlineResilience: 60,
      interoperabilityScore: 88,
      privacyAuditBalance: 72,
      bankCasaRate: 3.2,
    },
  },
  {
    id: "chn_ecny_superapp",
    shortLabel: "Tiongkok e-CNY",
    episode: "Tiongkok — Digital Yuan (e-CNY) & Integrasi Super-App",
    categoryTag: "Benchmark Global",
    period: "2020–2025",
    contextSummary:
      "e-CNY beroperasi dengan arsitektur dua tingkat (tanpa bunga untuk menjaga bank) dan fitur dompet perangkat keras luring, berdampingan dengan dominasi Alipay/WeChat Pay.",
    structuralLesson:
      "Menetapkan bunga 0% dan batas tingkat dompet berhasil menahan perpindahan besar-besaran simpanan bank meski distribusi e-CNY menjangkau ratusan juta penduduk.",
    defaultParams: {
      cbdcHoldingCap: 15,
      cbdcTieredRate: 0.0,
      instantRailAdoption: 94,
      merchantMdrFee: 0.25,
      cbLiquidityRecycling: 85,
      bankingStressShock: 14,
      offlineResilience: 86,
      interoperabilityScore: 84,
      privacyAuditBalance: 44,
      bankCasaRate: 1.9,
    },
  },
  {
    id: "ind_upi_erupee",
    shortLabel: "India UPI & e-Rupee",
    episode: "India — Unified Payments Interface (UPI) & Uji Coba e-Rupee",
    categoryTag: "Benchmark Global",
    period: "2016–2025",
    contextSummary:
      "Kebijakan zero-MDR pada UPI memicu lonjakan transaksi ritel harian hingga miliaran kali dan menarik pedagang mikro ke dalam sistem kredit formal.",
    structuralLesson:
      "Tarif transaksi mendekati nol mempercepat adopsi massa, tetapi perlu mekanisme kompensasi berkelanjutan bagi bank penyedia infrastruktur agar layanan tetap andal.",
    defaultParams: {
      cbdcHoldingCap: 6,
      cbdcTieredRate: 0.0,
      instantRailAdoption: 93,
      merchantMdrFee: 0.0,
      cbLiquidityRecycling: 75,
      bankingStressShock: 10,
      offlineResilience: 74,
      interoperabilityScore: 89,
      privacyAuditBalance: 68,
      bankCasaRate: 2.7,
    },
  },
  {
    id: "swe_ekrona_cashless",
    shortLabel: "Swedia e-Krona",
    episode: "Swedia — Riksbank e-Krona di Ekonomi Hampir Tanpa Tunai",
    categoryTag: "Benchmark Global",
    period: "2017–2025",
    contextSummary:
      "Penggunaan uang tunai merosot di bawah 10% transaksi; fokus utama Riksbank pada e-Krona adalah memastikan ketersediaan uang publik saat gangguan jaringan swasta/siber.",
    structuralLesson:
      "Di ekonomi tanpa tunai, CBDC berfungsi sebagai infrastruktur cadangan publik dan penjaga persaingan biaya pedagang melawan oligopoli kartu.",
    defaultParams: {
      cbdcHoldingCap: 12,
      cbdcTieredRate: 0.5,
      instantRailAdoption: 90,
      merchantMdrFee: 0.45,
      cbLiquidityRecycling: 82,
      bankingStressShock: 8,
      offlineResilience: 88,
      interoperabilityScore: 91,
      privacyAuditBalance: 84,
      bankCasaRate: 1.5,
    },
  },
  {
    id: "bhs_sand_dollar",
    shortLabel: "Bahama Sand Dollar",
    episode: "Bahama — Sand Dollar untuk Inklusi Kepulauan Terpencil",
    categoryTag: "Benchmark Kepulauan",
    period: "2020–2025",
    contextSummary:
      "Dirancang untuk menjangkau pulau-pulau kecil yang ditinggalkan cabang bank fisik dengan fitur offline berisiko rendah dan batas kepemilikan dompet bertingkat.",
    structuralLesson:
      "Negara kepulauan memperoleh manfaat inklusi terbesar dari CBDC apabila diintegrasikan dengan jaringan pedagang lokal, pendidikan literasi, dan mode offline tangguh.",
    defaultParams: {
      cbdcHoldingCap: 7,
      cbdcTieredRate: 0.0,
      instantRailAdoption: 44,
      merchantMdrFee: 0.5,
      cbLiquidityRecycling: 70,
      bankingStressShock: 16,
      offlineResilience: 90,
      interoperabilityScore: 56,
      privacyAuditBalance: 70,
      bankCasaRate: 1.75,
    },
  },
];

export function runPaymentCbdcSimulation(
  rawParams: PaymentCbdcParams
): PaymentCbdcResult {
  const p: PaymentCbdcParams = {
    cbdcHoldingCap: clamp(rawParams.cbdcHoldingCap, 1, 50),
    cbdcTieredRate: clamp(rawParams.cbdcTieredRate, 0, 4.0),
    instantRailAdoption: clamp(rawParams.instantRailAdoption, 15, 96),
    merchantMdrFee: clamp(rawParams.merchantMdrFee, 0, 2.5),
    cbLiquidityRecycling: clamp(rawParams.cbLiquidityRecycling, 0, 100),
    bankingStressShock: clamp(rawParams.bankingStressShock, 0, 80),
    offlineResilience: clamp(rawParams.offlineResilience, 10, 95),
    interoperabilityScore: clamp(rawParams.interoperabilityScore, 20, 95),
    privacyAuditBalance: clamp(rawParams.privacyAuditBalance, 20, 95),
    bankCasaRate: clamp(rawParams.bankCasaRate, 0.5, 5.0),
  };

  // Bindseil Holding Cap & Tiered Remuneration Mechanics
  const capFactor = clamp((p.cbdcHoldingCap - 1) / 49, 0.02, 1.0);
  const rateSpread = clamp(p.cbdcTieredRate - p.bankCasaRate, -3.5, 3.5);
  const ratePull = clamp(4.2 + (rateSpread + 1.5) * 4.4, 1.2, 26.5);
  const stressRunFactor =
    p.bankingStressShock * 0.25 * Math.pow(capFactor, 0.72);

  const depositShiftToCbdcPct = round1(
    clamp(
      0.9 +
        capFactor * (ratePull + p.interoperabilityScore * 0.055) +
        stressRunFactor,
      0.8,
      44.0
    )
  );

  // Brunnermeier-Niepelt Liquidity Recycling Offset
  const unrecycledOutflow =
    depositShiftToCbdcPct * (1 - (p.cbLiquidityRecycling / 100) * 0.84);
  const bankFundingSpreadBps = round1(
    clamp(18 + unrecycledOutflow * 9.8 + p.bankingStressShock * 1.35, 14, 390)
  );
  const bankCreditCapacityIdx = round1(
    clamp(
      103.5 -
        unrecycledOutflow * 1.88 -
        p.bankingStressShock * 0.14 +
        p.instantRailAdoption * 0.055,
      46,
      108
    )
  );

  // Baumol-Tobin Transaction Cost Savings & Formalization
  const transactionSavingsPctGdp = round2(
    clamp(
      0.16 +
        p.instantRailAdoption * 0.0145 +
        p.interoperabilityScore * 0.0058 +
        p.offlineResilience * 0.0028 -
        p.merchantMdrFee * 0.21,
      0.15,
      2.4
    )
  );

  const msmeFormalizationPct = round1(
    clamp(
      16 +
        p.instantRailAdoption * 0.63 +
        p.offlineResilience * 0.16 +
        p.privacyAuditBalance * 0.08 -
        p.merchantMdrFee * 8.2,
      14,
      95
    )
  );

  const digitalVelocityIdx = round2(
    clamp(
      1.02 +
        (p.instantRailAdoption / 100) * 0.92 +
        (p.interoperabilityScore / 100) * 0.36 -
        p.merchantMdrFee * 0.11,
      1.0,
      2.45
    )
  );

  const inclusionScore = round1(
    clamp(
      20 +
        p.instantRailAdoption * 0.38 +
        p.offlineResilience * 0.28 +
        p.privacyAuditBalance * 0.14 +
        p.interoperabilityScore * 0.12 -
        p.merchantMdrFee * 7.5,
      15,
      97
    )
  );

  // 4 Payment Channel Share Allocation (sums to 100%)
  const rawCbdcShare = clamp(
    4 + depositShiftToCbdcPct * 0.92 + p.offlineResilience * 0.11,
    3,
    46
  );
  const rawInstantShare = clamp(
    p.instantRailAdoption * 0.56 - p.merchantMdrFee * 3.8,
    10,
    58
  );
  const rawCashShare = clamp(
    58 - p.instantRailAdoption * 0.48 - rawCbdcShare * 0.36 + p.merchantMdrFee * 4.5,
    6,
    62
  );
  const rawCardWireShare = Math.max(
    8,
    100 - rawCbdcShare - rawInstantShare - rawCashShare
  );
  const totalRaw =
    rawCbdcShare + rawInstantShare + rawCashShare + rawCardWireShare;

  const instantShare = round1((rawInstantShare / totalRaw) * 100);
  const cbdcShare = round1((rawCbdcShare / totalRaw) * 100);
  const cardShare = round1((rawCardWireShare / totalRaw) * 100);
  const cashShare = round1(
    Math.max(4, 100 - instantShare - cbdcShare - cardShare)
  );

  const channels: PaymentChannelBreakdown[] = [
    {
      channelId: "instant_rail",
      label: "Rel Instan (QRIS / BI-FAST)",
      examples: "QRIS, BI-FAST, Pix, UPI",
      sharePct: instantShare,
      avgFeePct: round2(p.merchantMdrFee),
      settlementTime: "< 2 detik",
      msmeReachIdx: round1(
        clamp(32 + p.instantRailAdoption * 0.65 - p.merchantMdrFee * 8, 20, 98)
      ),
    },
    {
      channelId: "cbdc_retail",
      label: "CBDC Ritel (Rupiah Digital)",
      examples: "Dompet Proyek Garuda / e-CNY / Sand Dollar",
      sharePct: cbdcShare,
      avgFeePct: round2(Math.max(0, p.merchantMdrFee * 0.25)),
      settlementTime: "Final Seketika",
      msmeReachIdx: round1(
        clamp(22 + p.offlineResilience * 0.55 + p.interoperabilityScore * 0.2, 15, 96)
      ),
    },
    {
      channelId: "card_wire",
      label: "Kartu & Transfer Konvensional",
      examples: "Kartu debit/kredit, kliring SKN, RTGS",
      sharePct: cardShare,
      avgFeePct: round2(clamp(1.25 + p.merchantMdrFee * 0.55, 0.8, 2.9)),
      settlementTime: "Detik – T+2 hari",
      msmeReachIdx: round1(clamp(28 + p.interoperabilityScore * 0.24, 20, 72)),
    },
    {
      channelId: "physical_cash",
      label: "Tunai Fisik",
      examples: "Uang kertas, setoran cabang, kurir kas",
      sharePct: cashShare,
      avgFeePct: 1.65,
      settlementTime: "Manual & Biaya Cetak/Kas",
      msmeReachIdx: 88,
    },
  ];

  // Uncapped Counterfactual Comparison for 12-Quarter Timeline
  const uncappedSim =
    p.cbdcHoldingCap >= 45 && p.cbLiquidityRecycling <= 20
      ? null
      : {
          shiftBase: clamp(
            depositShiftToCbdcPct +
              (1 - capFactor) * (10 + p.bankingStressShock * 0.16),
            8,
            45
          ),
          creditBase: clamp(
            bankCreditCapacityIdx - (1 - capFactor) * 14 - (p.cbLiquidityRecycling / 100) * 10,
            44,
            98
          ),
        };

  const timeline: PaymentTimelinePoint[] = [];
  for (let q = 1; q <= 12; q++) {
    const tNorm = (q - 1) / 11;
    const ramp = 0.45 + 0.55 * (1 - Math.exp(-q * 0.34));
    const qShift = round1(clamp(depositShiftToCbdcPct * ramp, 0.6, 45.0));
    const qCredit = round1(
      clamp(
        100 - (100 - bankCreditCapacityIdx) * ramp + tNorm * 1.5,
        44,
        108
      )
    );
    const qVel = round2(clamp(1 + (digitalVelocityIdx - 1) * ramp, 1.0, 2.5));

    const cfShift = round1(
      clamp(
        (uncappedSim ? uncappedSim.shiftBase : depositShiftToCbdcPct) * ramp,
        2.0,
        46.0
      )
    );
    const cfCredit = round1(
      clamp(
        100 -
          (100 - (uncappedSim ? uncappedSim.creditBase : bankCreditCapacityIdx)) *
            ramp,
        42,
        102
      )
    );

    timeline.push({
      quarter: q,
      label: `K${q}`,
      depositShiftPct: qShift,
      uncappedStressShiftPct: cfShift,
      creditCapacityIdx: qCredit,
      uncappedStressCreditIdx: cfCredit,
      digitalVelocityIdx: qVel,
    });
  }

  let liquidityStatus: PaymentLiquidityStatus;
  if (
    bankCreditCapacityIdx >= 92 &&
    transactionSavingsPctGdp >= 1.3 &&
    depositShiftToCbdcPct <= 14.0
  ) {
    liquidityStatus = "Ekosistem Digital Berimbang & Inklusif";
  } else if (
    depositShiftToCbdcPct > 14.0 &&
    bankCreditCapacityIdx >= 85 &&
    p.cbLiquidityRecycling >= 55
  ) {
    liquidityStatus = "Likuiditas Dijaga Daur Ulang BI";
  } else if (bankCreditCapacityIdx < 83 || depositShiftToCbdcPct >= 20.0) {
    liquidityStatus = "Disintermediasi & Pengetatan Kredit";
  } else {
    liquidityStatus = "Transisi Pembayaran Digital Bertahap";
  }

  let policySummary: string;
  if (liquidityStatus === "Ekosistem Digital Berimbang & Inklusif") {
    policySummary =
      "Pembayaran instan berbiaya rendah memformalkan UMKM dan menghemat biaya transaksi nasional, sementara batas kepemilikan CBDC menjaga dana pihak ketiga perbankan tetap stabil.";
  } else if (liquidityStatus === "Likuiditas Dijaga Daur Ulang BI") {
    policySummary =
      "Konversi deposito ke CBDC cukup tinggi, namun fasilitas daur ulang likuiditas bank sentral menopang neraca bank sehingga penyaluran kredit ke sektor riil tetap terlindungi.";
  } else if (liquidityStatus === "Disintermediasi & Pengetatan Kredit") {
    policySummary =
      "Batas dompet CBDC terlalu longgar atau imbal hasil terlalu tinggi di tengah minimnya daur ulang likuiditas memicu migrasi CASA bank, menaikkan biaya dana, dan menekan kapasitas kredit.";
  } else {
    policySummary =
      "Sistem pembayaran sedang bertransformasi meninggalkan uang tunai; perlu perluasan adopsi rel instan dan ketahanan offline 3T agar inklusi meningkat lebih merata.";
  }

  return {
    transactionSavingsPctGdp,
    depositShiftToCbdcPct,
    bankCreditCapacityIdx,
    bankFundingSpreadBps,
    msmeFormalizationPct,
    digitalVelocityIdx,
    inclusionScore,
    liquidityStatus,
    channels,
    timeline,
    policySummary,
  };
}

export function buildCapRecyclingSweep(
  baseParams: PaymentCbdcParams
): CapRecyclingSweepPoint[] {
  const caps = [2, 6, 12, 18, 25, 32, 40, 50];
  return caps.map((cap) => {
    const lowRecycle = runPaymentCbdcSimulation({
      ...baseParams,
      cbdcHoldingCap: cap,
      cbLiquidityRecycling: 15,
    });
    const highRecycle = runPaymentCbdcSimulation({
      ...baseParams,
      cbdcHoldingCap: cap,
      cbLiquidityRecycling: 85,
    });
    return {
      cbdcHoldingCap: cap,
      depositShiftPct: lowRecycle.depositShiftToCbdcPct,
      creditLowRecycleIdx: lowRecycle.bankCreditCapacityIdx,
      creditHighRecycleIdx: highRecycle.bankCreditCapacityIdx,
    };
  });
}

export function buildRateSpreadSweep(
  baseParams: PaymentCbdcParams
): RateSpreadSweepPoint[] {
  const rates = [0.0, 0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0];
  return rates.map((rate) => {
    const sim = runPaymentCbdcSimulation({
      ...baseParams,
      cbdcTieredRate: rate,
      cbdcHoldingCap: Math.max(25, baseParams.cbdcHoldingCap),
    });
    return {
      cbdcTieredRate: rate,
      depositShiftPct: sim.depositShiftToCbdcPct,
      bankFundingSpreadBps: sim.bankFundingSpreadBps,
      bankCreditCapacityIdx: sim.bankCreditCapacityIdx,
    };
  });
}

export function buildInstantRailMdrSweep(
  baseParams: PaymentCbdcParams
): InstantRailMdrSweepPoint[] {
  const adoptions = [15, 25, 35, 45, 55, 65, 75, 85, 95];
  return adoptions.map((adopt) => {
    const lowMdr = runPaymentCbdcSimulation({
      ...baseParams,
      instantRailAdoption: adopt,
      merchantMdrFee: 0.15,
    });
    const highMdr = runPaymentCbdcSimulation({
      ...baseParams,
      instantRailAdoption: adopt,
      merchantMdrFee: 1.8,
    });
    return {
      instantRailAdoption: adopt,
      savingsLowMdrPctGdp: lowMdr.transactionSavingsPctGdp,
      savingsHighMdrPctGdp: highMdr.transactionSavingsPctGdp,
      msmeLowMdrPct: lowMdr.msmeFormalizationPct,
      msmeHighMdrPct: highMdr.msmeFormalizationPct,
    };
  });
}

export function loadSavedPaymentScenarios(): SavedPaymentScenario[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_PAYMENT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function savePaymentScenario(
  name: string,
  activeCase: PaymentCaseStudy,
  params: PaymentCbdcParams,
  result: PaymentCbdcResult
): SavedPaymentScenario[] {
  const existing = loadSavedPaymentScenarios();
  const nextItem: SavedPaymentScenario = {
    id: `pay_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name,
    caseId: activeCase.id,
    caseLabel: activeCase.shortLabel,
    params: { ...params },
    transactionSavingsPctGdp: result.transactionSavingsPctGdp,
    depositShiftToCbdcPct: result.depositShiftToCbdcPct,
    bankCreditCapacityIdx: result.bankCreditCapacityIdx,
    msmeFormalizationPct: result.msmeFormalizationPct,
    liquidityStatus: result.liquidityStatus,
    createdAt: new Date().toISOString(),
  };
  const updated = [nextItem, ...existing].slice(0, 6);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_PAYMENT_KEY, JSON.stringify(updated));
    } catch {
      // ignore storage quota errors
    }
  }
  return updated;
}

export function deletePaymentScenario(id: string): SavedPaymentScenario[] {
  const next = loadSavedPaymentScenarios().filter((s) => s.id !== id);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_PAYMENT_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }
  return next;
}

export function clearPaymentScenarios(): SavedPaymentScenario[] {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(STORAGE_PAYMENT_KEY);
    } catch {
      // ignore storage errors
    }
  }
  return [];
}
