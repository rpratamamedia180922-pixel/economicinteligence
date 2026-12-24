export interface MaritimeLogisticsParams {
  dwellDays: number; // 1.5 - 8.0 hari waktu inap kontainer di pelabuhan
  backhaulRatio: number; // 10 - 85 % rasio muatan balik kapal dari timur ke barat
  tolLautSubsidy: number; // 0 - 70 % subsidi tarif angkut PSO Tol Laut
  hubSpokeIndex: number; // 20 - 95 poin efisiensi konsolidasi hub-and-spoke
  fleetEfficiency: number; // 25 - 95 poin modernisasi armada & kabotase
  bunkerShock: number; // -20 - 80 % guncangan harga BBM kapal & karbon maritim
  coldChainShare: number; // 10 - 90 % pangsa rantai dingin & agregasi perikanan
  customsDigital: number; // 20 - 95 poin digitalisasi manifes & bea cukai pelabuhan
  easternOutputGrowth: number; // 1 - 10 %/tahun pertumbuhan industri/komoditas timur
  weatherDisruption: number; // 5 - 75 % risiko cuaca ekstrem & gangguan selat
}

export type ConnectivityStatus =
  | "Koridor Terintegrasi & Efisien"
  | "Transisi Tol Laut Produktif"
  | "Ketergantungan Subsidi Angkut"
  | "Fragmentasi Kepulauan & Biaya Tinggi";

export interface CorridorBreakdown {
  corridorId: "west" | "central" | "east" | "outer";
  label: string;
  routeExample: string;
  distanceNm: number;
  baseFreightPct: number;
  dwellCongestionPct: number;
  emptyBackhaulPct: number;
  bunkerChokepointPct: number;
  subsidyOffsetPct: number;
  netIcebergMarkupPct: number;
  deliveredPriceIdx: number;
}

export interface MaritimeTimelinePoint {
  year: number;
  label: string;
  logisticsCostPctGdp: number;
  counterfactualLogisticsPct: number;
  eastWestPriceDisparityPct: number;
  counterfactualDisparityPct: number;
  effectiveBackhaulPct: number;
  connectivityIdx: number;
}

export interface MaritimeLogisticsResult {
  logisticsCostPctGdp: number;
  eastWestPriceDisparityPct: number;
  effectiveBackhaulPct: number;
  maritimeConnectivityIdx: number;
  annualFiscalSubsidyTrillionIdr: number;
  coldChainSpoilagePct: number;
  subsidyEfficiencyScore: number;
  connectivityStatus: ConnectivityStatus;
  corridors: CorridorBreakdown[];
  timeline: MaritimeTimelinePoint[];
  policySummary: string;
}

export interface MaritimeCaseStudy {
  id: string;
  shortLabel: string;
  episode: string;
  categoryTag: string;
  period: string;
  contextSummary: string;
  structuralLesson: string;
  defaultParams: MaritimeLogisticsParams;
}

export interface MaritimePreset {
  id: string;
  label: string;
  description: string;
  params: MaritimeLogisticsParams;
}

export interface SavedMaritimeScenario {
  id: string;
  name: string;
  caseId: string;
  caseLabel: string;
  params: MaritimeLogisticsParams;
  logisticsCostPctGdp: number;
  eastWestPriceDisparityPct: number;
  effectiveBackhaulPct: number;
  maritimeConnectivityIdx: number;
  annualFiscalSubsidyTrillionIdr: number;
  connectivityStatus: ConnectivityStatus;
  createdAt: string;
}

export interface BackhaulSubsidySweepPoint {
  backhaulRatio: number;
  disparityWithSubsidy: number;
  disparityZeroSubsidy: number;
  fiscalCostWithSubsidy: number;
  logisticsCostWithSubsidy: number;
}

export interface DwellLogisticsSweepPoint {
  dwellDays: number;
  logisticsCostPctGdp: number;
  coldChainSpoilagePct: number;
  eastWestDisparityPct: number;
}

export interface BunkerResilienceSweepPoint {
  bunkerShock: number;
  costLegacyFleetPct: number;
  costModernFleetPct: number;
  disparityLegacyPct: number;
  disparityModernPct: number;
}

const STORAGE_MARITIME_KEY = "ei_maritime_logistics_scenarios_v1";

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export const DEFAULT_MARITIME_PARAMS: MaritimeLogisticsParams = {
  dwellDays: 3.4,
  backhaulRatio: 26,
  tolLautSubsidy: 35,
  hubSpokeIndex: 56,
  fleetEfficiency: 52,
  bunkerShock: 10,
  coldChainShare: 34,
  customsDigital: 58,
  easternOutputGrowth: 5.5,
  weatherDisruption: 28,
};

export const MARITIME_PRESETS: MaritimePreset[] = [
  {
    id: "pre_toll_status_quo",
    label: "Pra-Tol Laut (Biaya Tinggi)",
    description:
      "Waktu inap pelabuhan panjang, muatan balik rendah, dan belum ada PSO pelayaran tetap ke kawasan timur.",
    params: {
      dwellDays: 6.2,
      backhaulRatio: 16,
      tolLautSubsidy: 0,
      hubSpokeIndex: 34,
      fleetEfficiency: 38,
      bunkerShock: 15,
      coldChainShare: 18,
      customsDigital: 32,
      easternOutputGrowth: 3.0,
      weatherDisruption: 35,
    },
  },
  {
    id: "subsidy_without_backhaul",
    label: "Subsidi Tarif Tanpa Muatan Balik",
    description:
      "Subsidi angkut PSO tinggi (60%) namun kapasitas rantai dingin dan muatan balik timur tetap lemah.",
    params: {
      dwellDays: 4.5,
      backhaulRatio: 18,
      tolLautSubsidy: 60,
      hubSpokeIndex: 48,
      fleetEfficiency: 46,
      bunkerShock: 12,
      coldChainShare: 22,
      customsDigital: 45,
      easternOutputGrowth: 3.5,
      weatherDisruption: 30,
    },
  },
  {
    id: "port_modern_backhaul",
    label: "Modernisasi Pelabuhan & Muatan Balik",
    description:
      "Pemangkasan dwell time (<2.2 hari), digitalisasi manifes penuh, rantai dingin perikanan, dan hub-and-spoke terpadu.",
    params: {
      dwellDays: 2.0,
      backhaulRatio: 64,
      tolLautSubsidy: 25,
      hubSpokeIndex: 84,
      fleetEfficiency: 82,
      bunkerShock: 5,
      coldChainShare: 76,
      customsDigital: 86,
      easternOutputGrowth: 7.8,
      weatherDisruption: 20,
    },
  },
  {
    id: "bunker_weather_shock",
    label: "Guncangan BBM & Cuaca Ekstrem",
    description:
      "Lonjakan harga bahan bakar maritim +65% bersamaan dengan gangguan musim gelombang tinggi di selat utama.",
    params: {
      dwellDays: 4.8,
      backhaulRatio: 26,
      tolLautSubsidy: 40,
      hubSpokeIndex: 52,
      fleetEfficiency: 44,
      bunkerShock: 65,
      coldChainShare: 32,
      customsDigital: 54,
      easternOutputGrowth: 4.2,
      weatherDisruption: 64,
    },
  },
];

export const MARITIME_CASE_STUDIES: MaritimeCaseStudy[] = [
  {
    id: "idn_eastern_corridor",
    shortLabel: "RI Timur (Tol Laut)",
    episode: "Koridor Indonesia Timur (Tanjung Perak → Sorong & Merauke)",
    categoryTag: "Studi Kasus Indonesia",
    period: "2015–2025",
    contextSummary:
      "Pelayaran tetap PSO Tol Laut dan pengoperasian Makassar New Port memangkas disparitas semen dan pangan pokok, namun rasio muatan balik timur masih sekitar 20–30%.",
    structuralLesson:
      "Subsidi angkut menurunkan harga cepat di pelabuhan singgah, tetapi ketahanan jangka panjang menuntut agregator rantai dingin perikanan dan komoditas balik.",
    defaultParams: { ...DEFAULT_MARITIME_PARAMS },
  },
  {
    id: "idn_west_central_trunk",
    shortLabel: "RI Barat–Hub Tengah",
    episode: "Koridor Utama Jawa–Sumatra & Hub Makassar (Priok–Belawan)",
    categoryTag: "Studi Kasus Indonesia",
    period: "2020–2025",
    contextSummary:
      "Arus barang manufaktur dan CPO menghasilkan muatan balik lebih seimbang (~54%), sementara INSW dan otomasi terminal menekan waktu inap ke ~2.7 hari.",
    structuralLesson:
      "Efisiensi pelabuhan hub dan digitalisasi bea cukai menghemat biaya inventaris perusahaan jauh lebih besar dibanding subsidi tarif langsung.",
    defaultParams: {
      dwellDays: 2.7,
      backhaulRatio: 54,
      tolLautSubsidy: 10,
      hubSpokeIndex: 72,
      fleetEfficiency: 66,
      bunkerShock: 8,
      coldChainShare: 52,
      customsDigital: 74,
      easternOutputGrowth: 6.2,
      weatherDisruption: 18,
    },
  },
  {
    id: "sgp_transshipment_hub",
    shortLabel: "Singapura PSA & Tuas",
    episode: "Singapura — Mega Hub Transshipment & Otomasi Pelabuhan",
    categoryTag: "Benchmark Global",
    period: "2018–2025",
    contextSummary:
      "Dwell time rata-rata ~1.5 hari berkat dermaga otomatis, sistem manifest digital terintegrasi penuh, dan utilisasi muatan konsolidasi global >80%.",
    structuralLesson:
      "Skala ekonomi hub-and-spoke dan kepastian waktu bongkar muat menjadikan biaya logistik terhadap PDB di bawah 9% tanpa subsidi tarif kapal domestik.",
    defaultParams: {
      dwellDays: 1.5,
      backhaulRatio: 82,
      tolLautSubsidy: 0,
      hubSpokeIndex: 94,
      fleetEfficiency: 92,
      bunkerShock: 5,
      coldChainShare: 88,
      customsDigital: 95,
      easternOutputGrowth: 5.0,
      weatherDisruption: 10,
    },
  },
  {
    id: "phl_roro_nautical",
    shortLabel: "Filipina Ro-Ro Highway",
    episode: "Filipina — Strong Republic Nautical Highway (Jaringan Ro-Ro)",
    categoryTag: "Benchmark Kepulauan",
    period: "2003–2024",
    contextSummary:
      "Integrasi kapal Roll-on/Roll-off langsung dengan truk darat antarpulau memangkas biaya penanganan kargo kontainer di pulau-pulau kecil tanpa crane berat.",
    structuralLesson:
      "Untuk pulau bervolume kecil, armada Ro-Ro dengan bongkar muat cepat mengurangi penalti dwell time dan biaya tenaga kerja pelabuhan secara drastis.",
    defaultParams: {
      dwellDays: 2.8,
      backhaulRatio: 48,
      tolLautSubsidy: 18,
      hubSpokeIndex: 68,
      fleetEfficiency: 62,
      bunkerShock: 14,
      coldChainShare: 46,
      customsDigital: 61,
      easternOutputGrowth: 5.8,
      weatherDisruption: 44,
    },
  },
  {
    id: "nor_short_sea_green",
    shortLabel: "Norwegia Short-Sea",
    episode: "Norwegia & Skandinavia — Short-Sea Shipping & Rantai Dingin",
    categoryTag: "Benchmark Global",
    period: "2016–2025",
    contextSummary:
      "Koridor pesisir memanfaatkan kapal hibrida-listrik efisien dan rantai dingin salmon/seafood bernilai tinggi sebagai muatan balik konsisten dari wilayah utara.",
    structuralLesson:
      "Komoditas perikanan bernilai tambah tinggi dengan rantai dingin lengkap mengubah rute pinggiran dari beban subsidi menjadi koridor komersial menguntungkan.",
    defaultParams: {
      dwellDays: 1.7,
      backhaulRatio: 74,
      tolLautSubsidy: 12,
      hubSpokeIndex: 86,
      fleetEfficiency: 90,
      bunkerShock: 10,
      coldChainShare: 89,
      customsDigital: 91,
      easternOutputGrowth: 6.4,
      weatherDisruption: 32,
    },
  },
  {
    id: "chn_yangtze_yangshan",
    shortLabel: "Tiongkok Yangtze–Yangshan",
    episode: "Tiongkok — Konsolidasi Feeder Sungai Yangtze & Pelabuhan Yangshan",
    categoryTag: "Benchmark Global",
    period: "2012–2025",
    contextSummary:
      "Jaringan tongkang sungai-laut berbiaya rendah menyuplai muatan industri pedalaman langsung ke terminal laut dalam otomatis dengan backhaul ekspor-impor rapat.",
    structuralLesson:
      "Integrasi kawasan industri pedalaman dengan terminal feeder terstandar menekan biaya logistik dari >18% PDB ke kisaran 14% meski jarak geografis luas.",
    defaultParams: {
      dwellDays: 1.9,
      backhaulRatio: 76,
      tolLautSubsidy: 15,
      hubSpokeIndex: 89,
      fleetEfficiency: 80,
      bunkerShock: 8,
      coldChainShare: 64,
      customsDigital: 88,
      easternOutputGrowth: 7.5,
      weatherDisruption: 22,
    },
  },
];

export function runMaritimeLogisticsSimulation(
  rawParams: MaritimeLogisticsParams
): MaritimeLogisticsResult {
  const p: MaritimeLogisticsParams = {
    dwellDays: clamp(rawParams.dwellDays, 1.5, 8.0),
    backhaulRatio: clamp(rawParams.backhaulRatio, 10, 85),
    tolLautSubsidy: clamp(rawParams.tolLautSubsidy, 0, 70),
    hubSpokeIndex: clamp(rawParams.hubSpokeIndex, 20, 95),
    fleetEfficiency: clamp(rawParams.fleetEfficiency, 25, 95),
    bunkerShock: clamp(rawParams.bunkerShock, -20, 80),
    coldChainShare: clamp(rawParams.coldChainShare, 10, 90),
    customsDigital: clamp(rawParams.customsDigital, 20, 95),
    easternOutputGrowth: clamp(rawParams.easternOutputGrowth, 1, 10),
    weatherDisruption: clamp(rawParams.weatherDisruption, 5, 75),
  };

  // Effective backhaul balances baseline return cargo, cold-chain aggregation, and regional growth.
  // Excessive freight subsidy without cold-chain/output creates mild private-cargo crowding out.
  const crowdingOutPenalty =
    p.tolLautSubsidy > 38 && p.coldChainShare < 35
      ? (p.tolLautSubsidy - 38) * 0.09
      : 0;
  const effectiveBackhaulPct = round1(
    clamp(
      p.backhaulRatio * 0.78 +
        p.coldChainShare * 0.14 +
        p.hubSpokeIndex * 0.08 +
        p.easternOutputGrowth * 0.75 -
        crowdingOutPenalty,
      10,
      92
    )
  );

  // Structural cost drivers (% markup baseline before distance scaling)
  const dwellCongestionDriver =
    (p.dwellDays - 0.85) * 3.15 * (1 - p.customsDigital / 215);
  const emptyBackhaulDriver =
    34 *
    Math.pow(1 - effectiveBackhaulPct / 100, 1.24) *
    (1 - p.hubSpokeIndex / 280);
  const bunkerDriver =
    (7.2 + Math.max(-3.5, p.bunkerShock * 0.145) + p.weatherDisruption * 0.13) *
    (1 - p.fleetEfficiency / 205);

  const corridorSpecs: Array<{
    corridorId: CorridorBreakdown["corridorId"];
    label: string;
    routeExample: string;
    distanceNm: number;
    distanceFactor: number;
    backhaulSensitivity: number;
    subsidyWeight: number;
  }> = [
    {
      corridorId: "west",
      label: "Koridor Barat",
      routeExample: "Tanjung Priok ↔ Belawan / Panjang",
      distanceNm: 790,
      distanceFactor: 0.48,
      backhaulSensitivity: 0.35,
      subsidyWeight: 0.18,
    },
    {
      corridorId: "central",
      label: "Hub Tengah",
      routeExample: "Tanjung Perak ↔ Makassar / Balikpapan",
      distanceNm: 450,
      distanceFactor: 0.78,
      backhaulSensitivity: 0.72,
      subsidyWeight: 0.55,
    },
    {
      corridorId: "east",
      label: "Indonesia Timur",
      routeExample: "Surabaya / Makassar ↔ Bitung / Sorong",
      distanceNm: 1580,
      distanceFactor: 1.42,
      backhaulSensitivity: 1.28,
      subsidyWeight: 1.15,
    },
    {
      corridorId: "outer",
      label: "Pulau Terluar",
      routeExample: "Sorong / Kupang ↔ Merauke / Tanimbar / Natuna",
      distanceNm: 2240,
      distanceFactor: 1.92,
      backhaulSensitivity: 1.55,
      subsidyWeight: 1.38,
    },
  ];

  const corridors: CorridorBreakdown[] = corridorSpecs.map((spec) => {
    const baseFreightPct = round1(
      (5.2 * spec.distanceFactor) * (1 - p.hubSpokeIndex / 320) * (1 - p.fleetEfficiency / 380)
    );
    const dwellCongestionPct = round1(
      dwellCongestionDriver * (0.68 + spec.distanceFactor * 0.32)
    );
    const emptyBackhaulPct = round1(
      emptyBackhaulDriver * spec.backhaulSensitivity
    );
    const bunkerChokepointPct = round1(
      bunkerDriver * (0.55 + spec.distanceFactor * 0.45)
    );

    const rawGrossCost =
      baseFreightPct +
      dwellCongestionPct +
      emptyBackhaulPct +
      bunkerChokepointPct;

    // Freight subsidy offsets base & empty-backhaul shipping cost, capped realistically
    const subsidyOffsetPct = round1(
      Math.min(
        rawGrossCost * 0.52,
        p.tolLautSubsidy * 0.25 * spec.subsidyWeight * (0.85 + p.hubSpokeIndex / 400)
      )
    );

    const netIcebergMarkupPct = round1(
      Math.max(3.2, rawGrossCost - subsidyOffsetPct)
    );
    const deliveredPriceIdx = round1(100 * (1 + netIcebergMarkupPct / 100));

    return {
      corridorId: spec.corridorId,
      label: spec.label,
      routeExample: spec.routeExample,
      distanceNm: spec.distanceNm,
      baseFreightPct,
      dwellCongestionPct,
      emptyBackhaulPct,
      bunkerChokepointPct,
      subsidyOffsetPct,
      netIcebergMarkupPct,
      deliveredPriceIdx,
    };
  });

  const westCorridor = corridors[0];
  const eastCorridor = corridors[2];
  const outerCorridor = corridors[3];

  const coldChainSpoilagePct = round1(
    clamp(
      (1 - p.coldChainShare / 100) * 14.5 +
        (p.dwellDays - 1.5) * 1.45 +
        p.weatherDisruption * 0.06 -
        p.customsDigital * 0.045,
      0.8,
      26.0
    )
  );

  // National logistics cost (% of GDP) combining port dwell, fleet, hub-spoke, backhaul & bunker
  const logisticsCostPctGdp = round2(
    clamp(
      7.4 +
        (p.dwellDays - 1.5) * 1.38 +
        (100 - effectiveBackhaulPct) * 0.068 +
        (100 - p.hubSpokeIndex) * 0.048 +
        (100 - p.fleetEfficiency) * 0.042 +
        (100 - p.customsDigital) * 0.031 +
        Math.max(-1.2, p.bunkerShock * 0.028 * (1 - p.fleetEfficiency / 190)) +
        p.weatherDisruption * 0.022 -
        p.tolLautSubsidy * 0.015,
      7.2,
      29.5
    )
  );

  // East-West price disparity (%) between outer/eastern archipelagic markets and western core
  const rawEastOuterMarkup =
    eastCorridor.netIcebergMarkupPct * 0.62 +
    outerCorridor.netIcebergMarkupPct * 0.38;
  const eastWestPriceDisparityPct = round1(
    clamp(
      rawEastOuterMarkup -
        westCorridor.netIcebergMarkupPct * 0.72 +
        coldChainSpoilagePct * 0.42,
      3.5,
      62.0
    )
  );

  // Maritime connectivity index (0-100)
  const maritimeConnectivityIdx = round1(
    clamp(
      24 +
        p.hubSpokeIndex * 0.31 +
        p.fleetEfficiency * 0.24 +
        p.customsDigital * 0.19 +
        effectiveBackhaulPct * 0.16 -
        (p.dwellDays - 1.5) * 3.1 -
        p.weatherDisruption * 0.12,
      12,
      98
    )
  );

  // Annual PSO Tol Laut fiscal burden (Rp Triliun/year)
  // Scales up when subsidizing empty return legs; falls as backhaul and hub consolidation improve
  const annualFiscalSubsidyTrillionIdr = round2(
    p.tolLautSubsidy <= 0.1
      ? 0
      : clamp(
          0.18 +
            (p.tolLautSubsidy / 10) *
              (1.36 - effectiveBackhaulPct / 155) *
              (1.16 - p.hubSpokeIndex / 360) *
              (1 + Math.max(0, p.bunkerShock) / 220),
          0.1,
          14.5
        )
  );

  // Disparity improvement relative to unsubsidized high-friction baseline per trillion fiscal spend
  const unsubsidizedCounterfactualDisparity =
    eastWestPriceDisparityPct +
    (eastCorridor.subsidyOffsetPct * 0.62 + outerCorridor.subsidyOffsetPct * 0.38);
  const disparityGainFromSubsidy = Math.max(
    0,
    unsubsidizedCounterfactualDisparity - eastWestPriceDisparityPct
  );
  const subsidyEfficiencyScore = round1(
    annualFiscalSubsidyTrillionIdr > 0.05
      ? clamp(
          (disparityGainFromSubsidy / annualFiscalSubsidyTrillionIdr) * 14 +
            effectiveBackhaulPct * 0.35 +
            p.hubSpokeIndex * 0.25 -
            Math.max(0, p.tolLautSubsidy - 35) * 0.28,
          12,
          98
        )
      : clamp(
          42 + effectiveBackhaulPct * 0.38 + p.hubSpokeIndex * 0.22 - p.dwellDays * 2.5,
          15,
          98
        )
  );

  // 12-Year trajectory modeling structural learning vs counterfactual status quo
  const baselineStaticLogistics = round2(
    clamp(logisticsCostPctGdp + p.tolLautSubsidy * 0.018 + 2.4, 9.5, 29.5)
  );
  const baselineStaticDisparity = round1(
    clamp(eastWestPriceDisparityPct + 6.5, 8.0, 62.0)
  );

  const timeline: MaritimeTimelinePoint[] = [];
  for (let y = 1; y <= 12; y++) {
    const tNorm = (y - 1) / 11;
    // Output growth & hub-spoke compounding lift backhaul over time
    const backhaulLearnGain =
      tNorm * (p.easternOutputGrowth * 1.65 + (p.coldChainShare - 25) * 0.14);
    const yrBackhaul = round1(
      clamp(effectiveBackhaulPct + backhaulLearnGain, 10, 92)
    );
    const yrLogisticsDrop =
      tNorm *
      ((p.hubSpokeIndex - 30) * 0.032 +
        (p.customsDigital - 30) * 0.025 +
        (p.easternOutputGrowth - 2) * 0.18 -
        Math.max(0, p.bunkerShock) * 0.008);
    const yrLogistics = round2(
      clamp(logisticsCostPctGdp - yrLogisticsDrop + 0.65 * (1 - tNorm), 7.0, 29.5)
    );
    const yrDisparityDrop =
      tNorm *
      (backhaulLearnGain * 0.42 +
        (p.hubSpokeIndex - 30) * 0.09 +
        p.tolLautSubsidy * 0.045);
    const yrDisparity = round1(
      clamp(eastWestPriceDisparityPct - yrDisparityDrop + 1.8 * (1 - tNorm), 3.2, 62.0)
    );
    const yrConn = round1(
      clamp(maritimeConnectivityIdx + tNorm * (p.easternOutputGrowth * 0.8 + 3.2), 12, 98)
    );

    const cfLogistics = round2(
      clamp(baselineStaticLogistics + tNorm * (p.bunkerShock * 0.015 + 0.4), 9.0, 30.0)
    );
    const cfDisparity = round1(
      clamp(baselineStaticDisparity + tNorm * (p.weatherDisruption * 0.03 + 0.6), 8.0, 64.0)
    );

    timeline.push({
      year: y,
      label: `Thn ${y}`,
      logisticsCostPctGdp: yrLogistics,
      counterfactualLogisticsPct: cfLogistics,
      eastWestPriceDisparityPct: yrDisparity,
      counterfactualDisparityPct: cfDisparity,
      effectiveBackhaulPct: yrBackhaul,
      connectivityIdx: yrConn,
    });
  }

  let connectivityStatus: ConnectivityStatus;
  if (logisticsCostPctGdp <= 12.8 && eastWestPriceDisparityPct <= 16.5) {
    connectivityStatus = "Koridor Terintegrasi & Efisien";
  } else if (logisticsCostPctGdp <= 16.8 && eastWestPriceDisparityPct <= 27.5) {
    connectivityStatus = "Transisi Tol Laut Produktif";
  } else if (p.tolLautSubsidy >= 35 && effectiveBackhaulPct < 38) {
    connectivityStatus = "Ketergantungan Subsidi Angkut";
  } else {
    connectivityStatus = "Fragmentasi Kepulauan & Biaya Tinggi";
  }

  let policySummary: string;
  if (connectivityStatus === "Koridor Terintegrasi & Efisien") {
    policySummary =
      "Pemangkasan dwelling time, otomasi bea cukai, dan muatan balik kuat menekan biaya logistik mendekati standar maritim global tanpa membebani APBN secara berlebihan.";
  } else if (connectivityStatus === "Transisi Tol Laut Produktif") {
    policySummary =
      "Tol Laut mulai menstabilkan harga wilayah timur, namun ruang penghematan terbesar berikutnya berasal dari mempercepat rantai dingin dan konsolidasi muatan balik.";
  } else if (connectivityStatus === "Ketergantungan Subsidi Angkut") {
    policySummary =
      "Subsidi PSO menahan lonjakan harga sementara di pelabuhan timur, tetapi tingginya pelayaran kapal kosong balik menyebabkan biaya fiskal per penurunan disparitas menjadi mahal.";
  } else {
    policySummary =
      "Kombinasi dwell time panjang, muatan balik tipis, dan gesekan biaya bunker menciptakan efek biaya esberg Samuelson yang tajam di Indonesia Timur dan pulau terluar.";
  }

  return {
    logisticsCostPctGdp,
    eastWestPriceDisparityPct,
    effectiveBackhaulPct,
    maritimeConnectivityIdx,
    annualFiscalSubsidyTrillionIdr,
    coldChainSpoilagePct,
    subsidyEfficiencyScore,
    connectivityStatus,
    corridors,
    timeline,
    policySummary,
  };
}

export function buildBackhaulSubsidySweep(
  baseParams: MaritimeLogisticsParams
): BackhaulSubsidySweepPoint[] {
  const levels = [10, 20, 30, 40, 50, 60, 70, 80, 85];
  return levels.map((ratio) => {
    const withSubsidy = runMaritimeLogisticsSimulation({
      ...baseParams,
      backhaulRatio: ratio,
      tolLautSubsidy: Math.max(30, baseParams.tolLautSubsidy),
    });
    const zeroSubsidy = runMaritimeLogisticsSimulation({
      ...baseParams,
      backhaulRatio: ratio,
      tolLautSubsidy: 0,
    });
    return {
      backhaulRatio: ratio,
      disparityWithSubsidy: withSubsidy.eastWestPriceDisparityPct,
      disparityZeroSubsidy: zeroSubsidy.eastWestPriceDisparityPct,
      fiscalCostWithSubsidy: withSubsidy.annualFiscalSubsidyTrillionIdr,
      logisticsCostWithSubsidy: withSubsidy.logisticsCostPctGdp,
    };
  });
}

export function buildDwellTimeLogisticsSweep(
  baseParams: MaritimeLogisticsParams
): DwellLogisticsSweepPoint[] {
  const daysList = [1.5, 2.2, 3.0, 3.8, 4.6, 5.5, 6.5, 7.5, 8.0];
  return daysList.map((days) => {
    const sim = runMaritimeLogisticsSimulation({
      ...baseParams,
      dwellDays: days,
    });
    return {
      dwellDays: days,
      logisticsCostPctGdp: sim.logisticsCostPctGdp,
      coldChainSpoilagePct: sim.coldChainSpoilagePct,
      eastWestDisparityPct: sim.eastWestPriceDisparityPct,
    };
  });
}

export function buildBunkerResilienceSweep(
  baseParams: MaritimeLogisticsParams
): BunkerResilienceSweepPoint[] {
  const shocks = [-20, -5, 10, 25, 40, 55, 70, 80];
  return shocks.map((shock) => {
    const legacy = runMaritimeLogisticsSimulation({
      ...baseParams,
      bunkerShock: shock,
      fleetEfficiency: 35,
      customsDigital: 35,
    });
    const modern = runMaritimeLogisticsSimulation({
      ...baseParams,
      bunkerShock: shock,
      fleetEfficiency: 88,
      customsDigital: 88,
    });
    return {
      bunkerShock: shock,
      costLegacyFleetPct: legacy.logisticsCostPctGdp,
      costModernFleetPct: modern.logisticsCostPctGdp,
      disparityLegacyPct: legacy.eastWestPriceDisparityPct,
      disparityModernPct: modern.eastWestPriceDisparityPct,
    };
  });
}

export function loadSavedMaritimeScenarios(): SavedMaritimeScenario[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_MARITIME_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveMaritimeScenario(
  name: string,
  activeCase: MaritimeCaseStudy,
  params: MaritimeLogisticsParams,
  result: MaritimeLogisticsResult
): SavedMaritimeScenario[] {
  const existing = loadSavedMaritimeScenarios();
  const nextItem: SavedMaritimeScenario = {
    id: `maritime_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name,
    caseId: activeCase.id,
    caseLabel: activeCase.shortLabel,
    params: { ...params },
    logisticsCostPctGdp: result.logisticsCostPctGdp,
    eastWestPriceDisparityPct: result.eastWestPriceDisparityPct,
    effectiveBackhaulPct: result.effectiveBackhaulPct,
    maritimeConnectivityIdx: result.maritimeConnectivityIdx,
    annualFiscalSubsidyTrillionIdr: result.annualFiscalSubsidyTrillionIdr,
    connectivityStatus: result.connectivityStatus,
    createdAt: new Date().toISOString(),
  };
  const updated = [nextItem, ...existing].slice(0, 6);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_MARITIME_KEY, JSON.stringify(updated));
    } catch {
      // ignore storage quota errors
    }
  }
  return updated;
}

export function deleteMaritimeScenario(id: string): SavedMaritimeScenario[] {
  const next = loadSavedMaritimeScenarios().filter((s) => s.id !== id);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_MARITIME_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }
  return next;
}

export function clearMaritimeScenarios(): SavedMaritimeScenario[] {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(STORAGE_MARITIME_KEY);
    } catch {
      // ignore storage errors
    }
  }
  return [];
}
