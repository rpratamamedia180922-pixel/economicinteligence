export type TradeInstrument = "tarif" | "kuota" | "subsidi";
export type EconomyScale = "kecil" | "besar";

export interface TradePolicyParams {
  instrument: TradeInstrument;
  scale: EconomyScale;
  /** Demand intercept a in Qd = a - b*P (P_max) */
  demandIntercept: number;
  /** Demand slope b > 0 in Qd = a - b*P */
  demandSlope: number;
  /** Domestic supply intercept c in Qs = max(0, c + d*P) */
  supplyIntercept: number;
  /** Domestic supply slope d > 0 in Qs = max(0, c + d*P) */
  supplySlope: number;
  /** Free-trade world price (USD/unit) */
  worldPrice: number;
  /** Specific tariff per unit (USD/unit) when instrument === "tarif" */
  tariff: number;
  /** Import quota ceiling (units) when instrument === "kuota" */
  quota: number;
  /** Domestic production subsidy per unit (USD/unit) when instrument === "subsidi" */
  subsidy: number;
  /** Foreign export supply slope e > 0 (large country only: XS = e * (Pw - Pw0) + M0) */
  foreignSupplySlope: number;
}

export interface TradePolicyOutcome {
  instrument: TradeInstrument;
  scale: EconomyScale;
  autarkyPrice: number;
  autarkyQuantity: number;
  freeTradeWorldPrice: number;
  freeTradeSupply: number;
  freeTradeDemand: number;
  freeTradeImports: number;
  /** Price paid by domestic consumers */
  consumerPrice: number;
  /** Price received by domestic producers */
  producerPrice: number;
  /** World price paid to foreign exporters (differs from freeTradeWorldPrice for large country) */
  effectiveWorldPrice: number;
  /** Implied wedge between domestic consumer price and effective world price */
  priceWedge: number;
  domesticSupply: number;
  domesticDemand: number;
  imports: number;
  isProhibitive: boolean;
  /** Welfare changes relative to free trade (exact monetary units) */
  consumerSurplusChange: number;
  producerSurplusChange: number;
  governmentRevenue: number;
  quotaRent: number;
  subsidyCost: number;
  dwlProduction: number;
  dwlConsumption: number;
  totalDwl: number;
  termsOfTradeGain: number;
  netWelfareChange: number;
  /** Human-readable 2-sentence cause-effect insight in Indonesian */
  narrativeId: string;
}

export interface TradePolicyPreset {
  id: string;
  label: string;
  shortLabel: string;
  contextBadge: string;
  unitLabel: string;
  descriptionId: string;
  policyNoteId: string;
  params: TradePolicyParams;
}

export interface RicardianPartner {
  code: string;
  name: string;
  shortName: string;
  summaryId: string;
  /** Base labor hours (total endowment L) */
  laborEndowment: number;
  /** Relative productivity multiplier per commodity pair key */
  productivityByPair: Record<
    string,
    {
      /** Labor required per unit of Good A in partner country */
      aPartnerLabor: number;
      /** Labor required per unit of Good B in partner country */
      bPartnerLabor: number;
      /** Labor required per unit of Good A in Indonesia */
      aIdnLabor: number;
      /** Labor required per unit of Good B in Indonesia */
      bIdnLabor: number;
      /** Default world relative price Pa / Pb */
      defaultWorldRelPrice: number;
    }
  >;
}

export interface RicardianCommodityPair {
  id: string;
  label: string;
  goodA: string;
  goodAUnit: string;
  goodB: string;
  goodBUnit: string;
  contextId: string;
}

export interface RicardianOutcome {
  idnMaxA: number;
  idnMaxB: number;
  partnerMaxA: number;
  partnerMaxB: number;
  /** Opportunity cost of 1 unit of Good A in terms of Good B */
  idnOppCostA: number;
  partnerOppCostA: number;
  /** Opportunity cost of 1 unit of Good B in terms of Good A */
  idnOppCostB: number;
  partnerOppCostB: number;
  idnAbsAdvA: boolean;
  idnAbsAdvB: boolean;
  idnCompAdv: "A" | "B" | "TIE";
  partnerCompAdv: "A" | "B" | "TIE";
  worldRelPriceMin: number;
  worldRelPriceMax: number;
  worldRelPriceActive: number;
  isTradeMutuallyBeneficial: boolean;
  /** Autarky consumption (50% labor each good) */
  idnAutarky: { a: number; b: number };
  partnerAutarky: { a: number; b: number };
  /** Production point based on user allocation slider (share of labor in Good A) */
  idnProduction: { a: number; b: number };
  partnerProduction: { a: number; b: number };
  /** Consumption after trading half of comparative-advantage output (if trade beneficial) */
  idnTradeConsumption: { a: number; b: number };
  partnerTradeConsumption: { a: number; b: number };
  /** Extra equivalent units gained in Good B terms vs autarky */
  idnGainValueInB: number;
  partnerGainValueInB: number;
  narrativeId: string;
}

export interface AseanGlobalBenchmark {
  country: string;
  code: string;
  region: "ASEAN" | "Global";
  avgTariffPct: number;
  tradeOpennessPct: number;
  ntmIndex: number;
  noteId: string;
}

export interface SavedTradeScenario {
  id: string;
  name: string;
  createdAt: string;
  instrument: TradeInstrument;
  scale: EconomyScale;
  tariffOrWedge: number;
  domesticPrice: number;
  imports: number;
  netWelfareChange: number;
  totalDwl: number;
  params: TradePolicyParams;
}

const STORAGE_TRADE_SCENARIOS_KEY = "ei_trade_scenarios_v1";
const MAX_SAVED_SCENARIOS = 6;

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function qtyDemand(p: TradePolicyParams, price: number): number {
  return Math.max(0, p.demandIntercept - p.demandSlope * price);
}

function qtySupply(p: TradePolicyParams, price: number): number {
  return Math.max(0, p.supplyIntercept + p.supplySlope * price);
}

/**
 * Partial-equilibrium trade policy solver for Small and Large Open Economies.
 * Guarantees exact accounting identity:
 *   netWelfareChange = CS + PS + GovRev - SubsidyCost (+ TermsOfTrade already reflected via CS/PS/Gov)
 *   Specifically for small country: CS + PS + GovRev + QuotaRent - SubsidyCost = -(dwlProduction + dwlConsumption)
 *   For large country tariff: CS + PS + GovRev = termsOfTradeGain - (dwlProduction + dwlConsumption)
 */
export function computeTradePolicyOutcome(input: TradePolicyParams): TradePolicyOutcome {
  const d = Math.max(0.1, input.supplySlope);
  const b = Math.max(0.1, input.demandSlope);
  const a = input.demandIntercept;
  const c = input.supplyIntercept;
  const e = Math.max(0.2, input.foreignSupplySlope);

  const autarkyPrice = (a - c) / (b + d);
  const autarkyQuantity = Math.max(0, a - b * autarkyPrice);

  const pw0 = clamp(input.worldPrice, 1, autarkyPrice - 0.5);
  const qs0 = qtySupply(input, pw0);
  const qd0 = qtyDemand(input, pw0);
  const m0 = Math.max(0, qd0 - qs0);

  let consumerPrice = pw0;
  let producerPrice = pw0;
  let effectiveWorldPrice = pw0;
  let isProhibitive = false;
  let governmentRevenue = 0;
  let quotaRent = 0;
  let subsidyCost = 0;

  if (input.instrument === "tarif") {
    const t = Math.max(0, input.tariff);
    const maxWedge = Math.max(0, autarkyPrice - pw0);

    if (input.scale === "kecil") {
      if (t >= maxWedge) {
        consumerPrice = autarkyPrice;
        producerPrice = autarkyPrice;
        effectiveWorldPrice = pw0;
        isProhibitive = true;
      } else {
        consumerPrice = pw0 + t;
        producerPrice = pw0 + t;
        effectiveWorldPrice = pw0;
      }
    } else {
      // Large country: domestic import demand M(Pd) = m0 - (b + d)*(Pd - pw0)
      // Foreign export supply XS(Pw) = m0 + e*(Pw - pw0), with Pd = Pw + t
      // Solve m0 - (b+d)*(Pw + t - pw0) = m0 + e*(Pw - pw0)
      // => -(b+d)*t = (b + d + e)*(Pw - pw0)
      // => Pw = pw0 - ((b+d)/(b+d+e))*t
      // => Pd = pw0 + (e/(b+d+e))*t
      const passThrough = e / (b + d + e);
      const tProhibitive = maxWedge / passThrough;
      if (t >= tProhibitive) {
        consumerPrice = autarkyPrice;
        producerPrice = autarkyPrice;
        effectiveWorldPrice = Math.max(1, pw0 - m0 / e);
        isProhibitive = true;
      } else {
        consumerPrice = pw0 + passThrough * t;
        producerPrice = consumerPrice;
        effectiveWorldPrice = pw0 - ((b + d) / (b + d + e)) * t;
      }
    }
  } else if (input.instrument === "kuota") {
    const targetQuota = clamp(input.quota, 0, m0);
    // Find domestic price where Qd - Qs = targetQuota => (a-c) - (b+d)*Pd = targetQuota
    const pdFromQuota = (a - c - targetQuota) / (b + d);
    consumerPrice = clamp(pdFromQuota, pw0, autarkyPrice);
    producerPrice = consumerPrice;
    isProhibitive = targetQuota <= 0.001;

    if (input.scale === "kecil" || isProhibitive) {
      effectiveWorldPrice = pw0;
    } else {
      // Foreign supply at restricted import volume falls along XS(Pw) = m0 + e*(Pw - pw0)
      effectiveWorldPrice = Math.max(1, pw0 - (m0 - targetQuota) / e);
    }
  } else {
    // Domestic production subsidy: consumers keep paying world price (no trade barrier)
    const s = Math.max(0, input.subsidy);
    const maxSubsidyToEliminateImports = Math.max(0, (qd0 - qs0) / d);
    const effectiveSubsidy = Math.min(s, maxSubsidyToEliminateImports);
    consumerPrice = pw0;
    producerPrice = pw0 + effectiveSubsidy;
    effectiveWorldPrice = pw0;
    isProhibitive = effectiveSubsidy >= maxSubsidyToEliminateImports && maxSubsidyToEliminateImports > 0;
  }

  const domesticDemand = qtyDemand(input, consumerPrice);
  const domesticSupply = qtySupply(input, producerPrice);
  const imports = Math.max(0, domesticDemand - domesticSupply);
  const priceWedge = Math.max(0, consumerPrice - effectiveWorldPrice);

  // Exact area calculations (trapezoid / triangle formulas)
  const csChange =
    input.instrument === "subsidi"
      ? 0
      : -0.5 * (qd0 + domesticDemand) * (consumerPrice - pw0);

  const psChange = 0.5 * (qs0 + domesticSupply) * (producerPrice - pw0);

  if (input.instrument === "tarif") {
    governmentRevenue = priceWedge * imports;
  } else if (input.instrument === "kuota") {
    quotaRent = priceWedge * imports;
  } else {
    const appliedSubsidy = producerPrice - pw0;
    subsidyCost = appliedSubsidy * domesticSupply;
  }

  const dwlProduction = 0.5 * Math.max(0, domesticSupply - qs0) * Math.max(0, producerPrice - pw0);
  const dwlConsumption = 0.5 * Math.max(0, qd0 - domesticDemand) * Math.max(0, consumerPrice - pw0);
  const totalDwl = dwlProduction + dwlConsumption;

  const termsOfTradeGain =
    input.scale === "besar" && imports > 0 ? Math.max(0, pw0 - effectiveWorldPrice) * imports : 0;

  // Compute net welfare change directly from components to keep internal consistency exact
  const netWelfareChange =
    input.instrument === "tarif"
      ? csChange + psChange + governmentRevenue
      : input.instrument === "kuota"
      ? csChange + psChange + quotaRent
      : csChange + psChange - subsidyCost;

  const narrativeId = buildTradeNarrative({
    instrument: input.instrument,
    scale: input.scale,
    isProhibitive,
    consumerPrice,
    pw0,
    effectiveWorldPrice,
    imports,
    m0,
    totalDwl,
    termsOfTradeGain,
    governmentRevenue,
    quotaRent,
    subsidyCost,
  });

  return {
    instrument: input.instrument,
    scale: input.scale,
    autarkyPrice: round2(autarkyPrice),
    autarkyQuantity: round2(autarkyQuantity),
    freeTradeWorldPrice: round2(pw0),
    freeTradeSupply: round2(qs0),
    freeTradeDemand: round2(qd0),
    freeTradeImports: round2(m0),
    consumerPrice: round2(consumerPrice),
    producerPrice: round2(producerPrice),
    effectiveWorldPrice: round2(effectiveWorldPrice),
    priceWedge: round2(priceWedge),
    domesticSupply: round2(domesticSupply),
    domesticDemand: round2(domesticDemand),
    imports: round2(imports),
    isProhibitive,
    consumerSurplusChange: round2(csChange),
    producerSurplusChange: round2(psChange),
    governmentRevenue: round2(governmentRevenue),
    quotaRent: round2(quotaRent),
    subsidyCost: round2(subsidyCost),
    dwlProduction: round2(dwlProduction),
    dwlConsumption: round2(dwlConsumption),
    totalDwl: round2(totalDwl),
    termsOfTradeGain: round2(termsOfTradeGain),
    netWelfareChange: round2(netWelfareChange),
    narrativeId,
  };
}

function buildTradeNarrative(args: {
  instrument: TradeInstrument;
  scale: EconomyScale;
  isProhibitive: boolean;
  consumerPrice: number;
  pw0: number;
  effectiveWorldPrice: number;
  imports: number;
  m0: number;
  totalDwl: number;
  termsOfTradeGain: number;
  governmentRevenue: number;
  quotaRent: number;
  subsidyCost: number;
}): string {
  const pctRise = args.pw0 > 0 ? Math.round(((args.consumerPrice - args.pw0) / args.pw0) * 100) : 0;

  if (args.instrument === "subsidi") {
    if (args.subsidyCost < 0.01) {
      return "Tanpa subsidi, pasar berada pada harga perdagangan bebas sehingga produksi dan konsumsi tetap efisien. Geser slider subsidi untuk melihat bagaimana dukungan biaya melindungi produsen tanpa menaikkan harga konsumen.";
    }
    return `Subsidi mendorong produksi lokal sehingga impor turun dari ${round2(args.m0)} menjadi ${round2(args.imports)} unit, sementara harga bagi konsumen tetap sebesar ${round2(args.pw0)}. Negara menanggung biaya anggaran ${round2(args.subsidyCost)} dan kerugian efisiensi produksi sebesar ${round2(args.totalDwl)}.`;
  }

  if (args.isProhibitive) {
    return `Hambatan dagang sudah prohibitif: harga domestik menyentuh titik autarki (${round2(args.consumerPrice)}) dan impor berhenti total. Konsumen kehilangan akses barang murah sehingga seluruh potensi efisiensi perdagangan bebas hilang sebagai kerugian bobot mati (${round2(args.totalDwl)}).`;
  }

  if (args.instrument === "kuota") {
    if (args.quotaRent < 0.01 && args.totalDwl < 0.01) {
      return "Kuota berada di batas impor perdagangan bebas sehingga belum mengubah harga pasar. Perkecil kuota untuk melihat pergeseran nilai selisih harga menjadi rente kuota bagi pemegang izin impor.";
    }
    return `Pembatasan kuota memangkas impor menjadi ${round2(args.imports)} unit dan menaikkan harga konsumen sekitar +${pctRise}%. Selisih harga senilai ${round2(args.quotaRent)} dinikmati sebagai rente kuota (bukan otomatis masuk kas negara), disertai kerugian bobot mati ${round2(args.totalDwl)}.`;
  }

  if (args.governmentRevenue < 0.01 && args.totalDwl < 0.01) {
    return "Pada tarif 0% (perdagangan bebas), konsumen menikmati harga dunia terendah dan impor mengisi celah kebutuhan domestik. Naikkan tarif untuk melihat bagaimana kenaikan harga melindungi produsen namun menimbulkan kerugian bobot mati.";
  }

  if (args.scale === "besar" && args.termsOfTradeGain > 0.01) {
    const netLabel =
      args.termsOfTradeGain >= args.totalDwl
        ? "melampaui kerugian bobot mati sehingga kesejahteraan nasional naik sementara (rawan retaliasi)"
        : "belum cukup menutup kerugian bobot mati sehingga kesejahteraan bersih tetap turun";
    return `Sebagai negara besar, tarif menekan harga ekspor dunia dari ${round2(args.pw0)} ke ${round2(args.effectiveWorldPrice)} dan menghasilkan keuntungan terms-of-trade sebesar ${round2(args.termsOfTradeGain)}. Efek ini ${netLabel} (${round2(args.totalDwl)}).`;
  }

  return `Tarif menaikkan harga konsumen sebesar +${pctRise}% dan menurunkan impor dari ${round2(args.m0)} menjadi ${round2(args.imports)} unit. Penerimaan negara sebesar ${round2(args.governmentRevenue)} membantu mengompensasi transfer dari konsumen, tetapi kerugian bobot mati ${round2(args.totalDwl)} tetap menjadi biaya bersih bagi perekonomian.`;
}

export const TRADE_POLICY_PRESETS: TradePolicyPreset[] = [
  {
    id: "textile_steel_idn",
    label: "Tarif Tekstil & Baja (Indonesia)",
    shortLabel: "Tekstil & Baja",
    contextBadge: "Proteksi Selektif · Indonesia",
    unitLabel: "Indeks USD/unit",
    descriptionId:
      "Simulasi bea masuk pengamanan untuk melindungi industri manufaktur padat karya dan baja hulu dari lonjakan impor murah.",
    policyNoteId:
      "Illustrasi terkalibrasi: proteksi menolong kapasitas lokal tetapi meningkatkan biaya input industri hilir dan pakaian konsumen.",
    params: {
      instrument: "tarif",
      scale: "kecil",
      demandIntercept: 120,
      demandSlope: 1.0,
      supplyIntercept: 10,
      supplySlope: 0.9,
      worldPrice: 34,
      tariff: 14,
      quota: 40,
      subsidy: 10,
      foreignSupplySlope: 2.2,
    },
  },
  {
    id: "rice_food_quota",
    label: "Kebijakan Kuota Beras & Pangan",
    shortLabel: "Kuota Beras",
    contextBadge: "Ketahanan Pangan · Indonesia",
    unitLabel: "Ribu Rp/kg (skala)",
    descriptionId:
      "Model pembatasan volume impor pangan pokok untuk menjaga harga gabah petani domestik sambil mengelola risiko kenaikan biaya rumah tangga.",
    policyNoteId:
      "Rente kuota muncul bila izin impor tidak dilelang secara terbuka; rumah tangga berpendapatan rendah paling sensitif terhadap kenaikan harga pangan.",
    params: {
      instrument: "kuota",
      scale: "kecil",
      demandIntercept: 115,
      demandSlope: 0.85,
      supplyIntercept: 18,
      supplySlope: 0.75,
      worldPrice: 30,
      tariff: 18,
      quota: 22,
      subsidy: 12,
      foreignSupplySlope: 2.0,
    },
  },
  {
    id: "rcep_free_trade",
    label: "Integrasi Perdagangan Bebas RCEP",
    shortLabel: "RCEP (0% Tarif)",
    contextBadge: "ASEAN + Mitra · Liberalisasi",
    unitLabel: "Indeks USD/unit",
    descriptionId:
      "Skenario penghapusan tarif lintas kawasan ASEAN, Tiongkok, Jepang, dan Korea Selatan guna memperluas efisiensi rantai pasok.",
    policyNoteId:
      "Tanpa tarif, harga konsumen berada pada titik terendah dan deadweight loss hilang; tantangan utama adalah adaptasi produsen kecil domestik.",
    params: {
      instrument: "tarif",
      scale: "kecil",
      demandIntercept: 125,
      demandSlope: 1.05,
      supplyIntercept: 8,
      supplySlope: 0.95,
      worldPrice: 32,
      tariff: 0,
      quota: 84,
      subsidy: 0,
      foreignSupplySlope: 2.6,
    },
  },
  {
    id: "nickel_downstream_subsidy",
    label: "Dukungan Hilirisasi & Baterai EV",
    shortLabel: "Hilirisasi EV",
    contextBadge: "Kebijakan Industri · Indonesia",
    unitLabel: "Indeks USD/unit",
    descriptionId:
      "Membandingkan subsidi produksi domestik untuk ekosistem baterai dan komponen kendaraan listrik agar harga konsumen tetap kompetitif.",
    policyNoteId:
      "Berbeda dari tarif, subsidi tidak menaikkan harga bagi konsumen tetapi membebani anggaran fiskal secara langsung.",
    params: {
      instrument: "subsidi",
      scale: "kecil",
      demandIntercept: 118,
      demandSlope: 0.95,
      supplyIntercept: 5,
      supplySlope: 0.9,
      worldPrice: 36,
      tariff: 12,
      quota: 45,
      subsidy: 16,
      foreignSupplySlope: 2.4,
    },
  },
  {
    id: "us_china_large_tariff",
    label: "Tarif Negara Besar (AS–Tiongkok)",
    shortLabel: "AS–Tiongkok",
    contextBadge: "Ekonomi Besar · Terms of Trade",
    unitLabel: "Indeks USD/unit",
    descriptionId:
      "Simulasi saat ekonomi besar memasang tarif tinggi sehingga sebagian beban tarif turun ke harga jual eksportir global—meski memicu risiko balasan.",
    policyNoteId:
      "Efek terms-of-trade hanya bertahan bila negara mitra tidak membalas; jika terjadi perang tarif, kedua pihak sama-sama merugi.",
    params: {
      instrument: "tarif",
      scale: "besar",
      demandIntercept: 130,
      demandSlope: 1.0,
      supplyIntercept: 8,
      supplySlope: 0.85,
      worldPrice: 40,
      tariff: 18,
      quota: 44,
      subsidy: 10,
      foreignSupplySlope: 1.4,
    },
  },
];

export const RICARDIAN_COMMODITY_PAIRS: RicardianCommodityPair[] = [
  {
    id: "textile_electronics",
    label: "Tekstil & Garmen vs Elektronik",
    goodA: "Tekstil",
    goodAUnit: "ribu lot",
    goodB: "Elektronik",
    goodBUnit: "ribu unit",
    contextId: "Contoh klasik pembagian kerja manufaktur Asia Tenggara dan Asia Timur.",
  },
  {
    id: "palm_machinery",
    label: "Olahan Sawit vs Mesin Industri",
    goodA: "Olahan Sawit",
    goodAUnit: "ribu ton",
    goodB: "Mesin Industri",
    goodBUnit: "unit",
    contextId: "Indonesia memiliki keunggulan sumber daya agraria dibanding negara maju padat modal.",
  },
  {
    id: "nickel_ev",
    label: "Nikel Olahan vs Baterai EV",
    goodA: "Nikel Olahan",
    goodAUnit: "ribu ton",
    goodB: "Baterai EV",
    goodBUnit: "paket",
    contextId: "Gambaran potensi pergeseran rantai nilai dari hulu ke manufaktur teknologi tinggi.",
  },
];

export const RICARDIAN_PARTNERS: RicardianPartner[] = [
  {
    code: "vnm",
    name: "Vietnam",
    shortName: "Vietnam",
    summaryId: "Rival sekaligus mitra manufaktur utama di ASEAN dengan efisiensi perakitan elektronik yang tinggi.",
    laborEndowment: 1200,
    productivityByPair: {
      textile_electronics: { aIdnLabor: 4, bIdnLabor: 12, aPartnerLabor: 4.5, bPartnerLabor: 8, defaultWorldRelPrice: 0.42 },
      palm_machinery: { aIdnLabor: 3, bIdnLabor: 10, aPartnerLabor: 5.5, bPartnerLabor: 9, defaultWorldRelPrice: 0.44 },
      nickel_ev: { aIdnLabor: 3.5, bIdnLabor: 14, aPartnerLabor: 6, bPartnerLabor: 11, defaultWorldRelPrice: 0.38 },
    },
  },
  {
    code: "mys",
    name: "Malaysia",
    shortName: "Malaysia",
    summaryId: "Hub semikonduktor dan perakitan bernilai tambah di kawasan ASEAN.",
    laborEndowment: 1200,
    productivityByPair: {
      textile_electronics: { aIdnLabor: 4, bIdnLabor: 12, aPartnerLabor: 5, bPartnerLabor: 6.5, defaultWorldRelPrice: 0.5 },
      palm_machinery: { aIdnLabor: 3, bIdnLabor: 10, aPartnerLabor: 3.6, bPartnerLabor: 7, defaultWorldRelPrice: 0.4 },
      nickel_ev: { aIdnLabor: 3.5, bIdnLabor: 14, aPartnerLabor: 5.5, bPartnerLabor: 8.5, defaultWorldRelPrice: 0.42 },
    },
  },
  {
    code: "chn",
    name: "Tiongkok",
    shortName: "Tiongkok",
    summaryId: "Ekonomi manufaktur terbesar dunia dengan keunggulan mutlak di banyak sektor, namun tetap untung berdagang lewat keunggulan komparatif.",
    laborEndowment: 1200,
    productivityByPair: {
      textile_electronics: { aIdnLabor: 4, bIdnLabor: 12, aPartnerLabor: 3.2, bPartnerLabor: 4.5, defaultWorldRelPrice: 0.5 },
      palm_machinery: { aIdnLabor: 3, bIdnLabor: 10, aPartnerLabor: 4.8, bPartnerLabor: 4.5, defaultWorldRelPrice: 0.62 },
      nickel_ev: { aIdnLabor: 3.5, bIdnLabor: 14, aPartnerLabor: 3.0, bPartnerLabor: 4.2, defaultWorldRelPrice: 0.48 },
    },
  },
  {
    code: "jpn",
    name: "Jepang",
    shortName: "Jepang",
    summaryId: "Mitra teknologi, permesinan presisi, dan rantai pasok otomotif utama Indonesia.",
    laborEndowment: 1200,
    productivityByPair: {
      textile_electronics: { aIdnLabor: 4, bIdnLabor: 12, aPartnerLabor: 4.2, bPartnerLabor: 4.0, defaultWorldRelPrice: 0.62 },
      palm_machinery: { aIdnLabor: 3, bIdnLabor: 10, aPartnerLabor: 6.0, bPartnerLabor: 3.5, defaultWorldRelPrice: 0.8 },
      nickel_ev: { aIdnLabor: 3.5, bIdnLabor: 14, aPartnerLabor: 5.2, bPartnerLabor: 5.0, defaultWorldRelPrice: 0.55 },
    },
  },
  {
    code: "usa",
    name: "Amerika Serikat",
    shortName: "AS",
    summaryId: "Pasar ekspor global besar dengan keunggulan di teknologi tinggi dan peralatan modal.",
    laborEndowment: 1200,
    productivityByPair: {
      textile_electronics: { aIdnLabor: 4, bIdnLabor: 12, aPartnerLabor: 4.5, bPartnerLabor: 4.2, defaultWorldRelPrice: 0.65 },
      palm_machinery: { aIdnLabor: 3, bIdnLabor: 10, aPartnerLabor: 5.5, bPartnerLabor: 3.8, defaultWorldRelPrice: 0.72 },
      nickel_ev: { aIdnLabor: 3.5, bIdnLabor: 14, aPartnerLabor: 4.8, bPartnerLabor: 4.6, defaultWorldRelPrice: 0.58 },
    },
  },
];

export function computeRicardianModel(
  partnerCode: string,
  pairId: string,
  worldRelPriceInput?: number,
  idnLaborShareA = 0.5
): RicardianOutcome {
  const partner = RICARDIAN_PARTNERS.find((p) => p.code === partnerCode) ?? RICARDIAN_PARTNERS[0];
  const pair = RICARDIAN_COMMODITY_PAIRS.find((c) => c.id === pairId) ?? RICARDIAN_COMMODITY_PAIRS[0];
  const spec = partner.productivityByPair[pair.id] ?? partner.productivityByPair.textile_electronics;
  const L = partner.laborEndowment;

  const idnMaxA = L / spec.aIdnLabor;
  const idnMaxB = L / spec.bIdnLabor;
  const partnerMaxA = L / spec.aPartnerLabor;
  const partnerMaxB = L / spec.bPartnerLabor;

  // Opportunity cost of 1 unit of A in terms of B = (labor per A) / (labor per B)
  const idnOppCostA = spec.aIdnLabor / spec.bIdnLabor;
  const partnerOppCostA = spec.aPartnerLabor / spec.bPartnerLabor;
  const idnOppCostB = spec.bIdnLabor / spec.aIdnLabor;
  const partnerOppCostB = spec.bPartnerLabor / spec.aPartnerLabor;

  const idnAbsAdvA = spec.aIdnLabor < spec.aPartnerLabor;
  const idnAbsAdvB = spec.bIdnLabor < spec.bPartnerLabor;

  const idnCompAdv: "A" | "B" | "TIE" =
    Math.abs(idnOppCostA - partnerOppCostA) < 0.001
      ? "TIE"
      : idnOppCostA < partnerOppCostA
      ? "A"
      : "B";
  const partnerCompAdv: "A" | "B" | "TIE" =
    idnCompAdv === "TIE" ? "TIE" : idnCompAdv === "A" ? "B" : "A";

  const minRel = Math.min(idnOppCostA, partnerOppCostA);
  const maxRel = Math.max(idnOppCostA, partnerOppCostA);
  const activeRel =
    worldRelPriceInput !== undefined
      ? clamp(worldRelPriceInput, Math.max(0.1, minRel * 0.7), maxRel * 1.3)
      : spec.defaultWorldRelPrice;

  const isTradeMutuallyBeneficial = activeRel > minRel && activeRel < maxRel;

  const idnAutarky = { a: round2(idnMaxA * 0.5), b: round2(idnMaxB * 0.5) };
  const partnerAutarky = { a: round2(partnerMaxA * 0.5), b: round2(partnerMaxB * 0.5) };

  const clampedShareA = clamp(idnLaborShareA, 0, 1);
  const idnProduction = {
    a: round2(idnMaxA * clampedShareA),
    b: round2(idnMaxB * (1 - clampedShareA)),
  };

  // Partner specializes according to its comparative advantage when trade is active
  const partnerSpecShareA = partnerCompAdv === "A" ? 1 : partnerCompAdv === "B" ? 0 : 0.5;
  const partnerProduction = {
    a: round2(partnerMaxA * partnerSpecShareA),
    b: round2(partnerMaxB * (1 - partnerSpecShareA)),
  };

  // Trade bundle: allocate 50% of total consumption value in Good B terms to each good at activeRel
  const idnIncomeInB = idnProduction.a * activeRel + idnProduction.b;
  const partnerIncomeInB = partnerProduction.a * activeRel + partnerProduction.b;

  const idnTradeConsumption = isTradeMutuallyBeneficial
    ? {
        a: round2((idnIncomeInB * 0.5) / activeRel),
        b: round2(idnIncomeInB * 0.5),
      }
    : { ...idnProduction };

  const partnerTradeConsumption = isTradeMutuallyBeneficial
    ? {
        a: round2((partnerIncomeInB * 0.5) / activeRel),
        b: round2(partnerIncomeInB * 0.5),
      }
    : { ...partnerProduction };

  const idnAutarkyValueInB = idnAutarky.a * activeRel + idnAutarky.b;
  const partnerAutarkyValueInB = partnerAutarky.a * activeRel + partnerAutarky.b;

  const idnGainValueInB = round2(idnIncomeInB - idnAutarkyValueInB);
  const partnerGainValueInB = round2(partnerIncomeInB - partnerAutarkyValueInB);

  let narrativeId: string;
  if (idnCompAdv === "TIE") {
    narrativeId = `Biaya peluang Indonesia dan ${partner.name} identik sehingga perdagangan tidak menghasilkan keunggulan komparatif tambahan.`;
  } else if (!isTradeMutuallyBeneficial) {
    narrativeId = `Harga relatif dunia (${round2(activeRel)}) berada di luar rentang saling menguntungkan (${round2(minRel)}–${round2(maxRel)} ${pair.goodB}/${pair.goodA}). Geser rasio harga ke tengah agar kedua negara sama-sama untung berdagang.`;
  } else {
    const idnGood = idnCompAdv === "A" ? pair.goodA : pair.goodB;
    const partnerGood = partnerCompAdv === "A" ? pair.goodA : pair.goodB;
    narrativeId = `Indonesia memiliki biaya peluang lebih rendah pada ${idnGood}, sementara ${partner.name} unggul komparatif pada ${partnerGood}. Dengan spesialisasi dan harga dunia ${round2(activeRel)}, kedua negara dapat mengonsumsi di luar batas PPF masing-masing.`;
  }

  return {
    idnMaxA: round2(idnMaxA),
    idnMaxB: round2(idnMaxB),
    partnerMaxA: round2(partnerMaxA),
    partnerMaxB: round2(partnerMaxB),
    idnOppCostA: round2(idnOppCostA),
    partnerOppCostA: round2(partnerOppCostA),
    idnOppCostB: round2(idnOppCostB),
    partnerOppCostB: round2(partnerOppCostB),
    idnAbsAdvA,
    idnAbsAdvB,
    idnCompAdv,
    partnerCompAdv,
    worldRelPriceMin: round2(minRel),
    worldRelPriceMax: round2(maxRel),
    worldRelPriceActive: round2(activeRel),
    isTradeMutuallyBeneficial,
    idnAutarky,
    partnerAutarky,
    idnProduction,
    partnerProduction,
    idnTradeConsumption,
    partnerTradeConsumption,
    idnGainValueInB,
    partnerGainValueInB,
    narrativeId,
  };
}

export const ASEAN_GLOBAL_BENCHMARKS: AseanGlobalBenchmark[] = [
  {
    country: "Indonesia",
    code: "IDN",
    region: "ASEAN",
    avgTariffPct: 5.8,
    tradeOpennessPct: 41.5,
    ntmIndex: 62,
    noteId: "Tarif moderat dengan peran besar pasar domestik dan fokus kebijakan hilirisasi komoditas.",
  },
  {
    country: "Vietnam",
    code: "VNM",
    region: "ASEAN",
    avgTariffPct: 5.1,
    tradeOpennessPct: 165.0,
    ntmIndex: 48,
    noteId: "Sangat terbuka dalam jaringan rantai pasok global lewat perjanjian dagang bilateral luas.",
  },
  {
    country: "Malaysia",
    code: "MYS",
    region: "ASEAN",
    avgTariffPct: 3.9,
    tradeOpennessPct: 132.4,
    ntmIndex: 42,
    noteId: "Tarif rendah mendukung pusat ekspor semikonduktor dan industri perantara.",
  },
  {
    country: "Thailand",
    code: "THA",
    region: "ASEAN",
    avgTariffPct: 6.4,
    tradeOpennessPct: 120.8,
    ntmIndex: 55,
    noteId: "Kuat di ekspor otomotif dan pangan olahan dengan proteksi selektif sektor pertanian.",
  },
  {
    country: "Singapura",
    code: "SGP",
    region: "ASEAN",
    avgTariffPct: 0.1,
    tradeOpennessPct: 311.2,
    ntmIndex: 18,
    noteId: "Model ekonomi pelabuhan bebas dengan tarif hampir nol dan keterbukaan sangat tinggi.",
  },
  {
    country: "Tiongkok",
    code: "CHN",
    region: "Global",
    avgTariffPct: 6.2,
    tradeOpennessPct: 37.8,
    ntmIndex: 68,
    noteId: "Raksasa manufaktur yang cukup besar memengaruhi harga dunia dalam dinamika tarif.",
  },
  {
    country: "Amerika Serikat",
    code: "USA",
    region: "Global",
    avgTariffPct: 3.3,
    tradeOpennessPct: 25.4,
    ntmIndex: 60,
    noteId: "Pasar konsumen besar dengan tarif rata-rata rendah tetapi aktif memakai bea khusus strategis.",
  },
];

export function loadSavedTradeScenarios(): SavedTradeScenario[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_TRADE_SCENARIOS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.slice(0, MAX_SAVED_SCENARIOS) : [];
  } catch {
    return [];
  }
}

export function saveTradeScenario(
  name: string,
  params: TradePolicyParams,
  outcome: TradePolicyOutcome
): SavedTradeScenario[] {
  const existing = loadSavedTradeScenarios();
  const cleanName = name.trim() || `Skenario ${existing.length + 1}`;
  const entry: SavedTradeScenario = {
    id: `ts_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: cleanName.slice(0, 48),
    createdAt: new Date().toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }),
    instrument: outcome.instrument,
    scale: outcome.scale,
    tariffOrWedge:
      outcome.instrument === "subsidi"
        ? params.subsidy
        : outcome.priceWedge,
    domesticPrice: outcome.consumerPrice,
    imports: outcome.imports,
    netWelfareChange: outcome.netWelfareChange,
    totalDwl: outcome.totalDwl,
    params: { ...params },
  };
  const next = [entry, ...existing].slice(0, MAX_SAVED_SCENARIOS);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_TRADE_SCENARIOS_KEY, JSON.stringify(next));
    } catch {
      // ignore quota failures
    }
  }
  return next;
}

export function deleteTradeScenario(id: string): SavedTradeScenario[] {
  const next = loadSavedTradeScenarios().filter((s) => s.id !== id);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_TRADE_SCENARIOS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }
  return next;
}

export function clearTradeScenarios(): SavedTradeScenario[] {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(STORAGE_TRADE_SCENARIOS_KEY);
    } catch {
      // ignore
    }
  }
  return [];
}
