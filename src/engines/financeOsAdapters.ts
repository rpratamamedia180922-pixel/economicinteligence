export type FinanceOsDomain =
  | "General Ledger"
  | "COA"
  | "Cost Center"
  | "Product Costing"
  | "Procurement"
  | "Supplier"
  | "Inventory"
  | "Budget"
  | "Forecast"
  | "Treasury"
  | "AP"
  | "AR"
  | "Cash Flow";

export interface FinanceOsAdapterMapping {
  domain: FinanceOsDomain;
  sourceEntity: string;
  linkedCoaCodes: string[];
  linkedMacroDrivers: string[];
  baselineMetricLabel: string;
  baselineValueIdr: number;
  projectedAnalyticalDeltaIdr: number;
  projectionLayer: "analytical_projection";
  compatibilityStatus: "Ready (Read-Only Mapping)";
  writeProtection: string;
  analyticalNote: string;
}

export interface FinanceOsCompatibilityBundle {
  companyId: string;
  companyName: string;
  basePeriod: string;
  readOnlyGuarantee: {
    mutatesActualGl: false;
    postsJournalEntry: false;
    altersApprovedBudget: false;
    storageLayer: "analytical_projection";
  };
  domains: FinanceOsAdapterMapping[];
}

export interface FinanceOsInputSnapshot {
  companyId: string;
  companyName: string;
  period: string;
  revenueIdr: number;
  cogsIdr: number;
  opexIdr: number;
  payrollIdr: number;
  logisticsIdr: number;
  interestExpenseIdr: number;
  operatingCashFlowIdr: number;
  workingCapitalIdr: number;
  capexIdr: number;
  totalDebtIdr: number;
  importCostSharePct: number;
  energyShareOfCogsPct: number;
  fxHedgeRatioPct: number;
  floatingRateDebtIdr: number;
  usdDebtIdrEq: number;
  coaAccounts: Array<{ accountCode: string; accountName: string; category: string; macroDriverCode: string | null }>;
}

/**
 * Finance OS Integration Foundation (Phase 3 Section 11)
 * Menyediakan 13 adapter pemetaan kompatibilitas antara indikator makro dan seluruh domain
 * Finance OS tanpa pernah mengubah GL aktual, mengirim jurnal, atau mengubah approved budget.
 */
export function buildFinanceOsAdapterMappings(
  snapshot: FinanceOsInputSnapshot,
  macroShocks: {
    fxDeltaPct: number;
    inflationDeltaPp: number;
    rateDeltaBps: number;
    brentDeltaPct: number;
    wageDeltaPp: number;
    gdpDeltaPp: number;
  }
): FinanceOsCompatibilityBundle {
  const findCoa = (cats: string[]) =>
    snapshot.coaAccounts
      .filter((a) => cats.includes(a.category))
      .map((a) => `${a.accountCode} (${a.accountName})`);

  const revDelta = Math.round(
    snapshot.revenueIdr * ((macroShocks.gdpDeltaPp * 1.2 + macroShocks.inflationDeltaPp * 0.5) / 100)
  );
  const importCogsDelta = Math.round(
    snapshot.cogsIdr *
      (snapshot.importCostSharePct / 100) *
      (1 - snapshot.fxHedgeRatioPct / 100) *
      (macroShocks.fxDeltaPct / 100)
  );
  const energyCogsDelta = Math.round(
    snapshot.cogsIdr * (snapshot.energyShareOfCogsPct / 100) * (macroShocks.brentDeltaPct / 100)
  );
  const wageOpexDelta = Math.round(snapshot.payrollIdr * (macroShocks.wageDeltaPp / 100));
  const logisticsDelta = Math.round(snapshot.logisticsIdr * ((macroShocks.brentDeltaPct * 0.55) / 100));
  const interestDelta = Math.round(snapshot.floatingRateDebtIdr * (macroShocks.rateDeltaBps / 10000));
  const inventoryValBase = Math.round(snapshot.workingCapitalIdr * 0.62);
  const inventoryDelta = Math.round(
    inventoryValBase *
      ((snapshot.importCostSharePct / 100) * (macroShocks.fxDeltaPct / 100) +
        macroShocks.inflationDeltaPp / 100)
  );
  const apBase = Math.round(snapshot.cogsIdr * 0.14);
  const arBase = Math.round(snapshot.revenueIdr * 0.13);
  const netOcfDelta = revDelta - (importCogsDelta + energyCogsDelta + wageOpexDelta + logisticsDelta + interestDelta);

  const domains: FinanceOsAdapterMapping[] = [
    {
      domain: "General Ledger",
      sourceEntity: "gl_snapshots (layer: actual)",
      linkedCoaCodes: snapshot.coaAccounts.map((a) => a.accountCode),
      linkedMacroDrivers: ["IDN_GDP_YOY", "IDN_CPI_YOY", "FX_USD_IDR", "IDN_BI_RATE"],
      baselineMetricLabel: "Pendapatan Aktual GL",
      baselineValueIdr: snapshot.revenueIdr,
      projectedAnalyticalDeltaIdr: revDelta,
      projectionLayer: "analytical_projection",
      compatibilityStatus: "Ready (Read-Only Mapping)",
      writeProtection: "Read-only; tidak mengirim journal entry ke GL aktual",
      analyticalNote: "Snapshot GL aktual digunakan semata-mata sebagai titik pangkal perbandingan.",
    },
    {
      domain: "COA",
      sourceEntity: "coa_accounts",
      linkedCoaCodes: findCoa(["revenue", "cogs", "opex", "interest"]),
      linkedMacroDrivers: Array.from(
        new Set(snapshot.coaAccounts.map((a) => a.macroDriverCode).filter((x): x is string => Boolean(x)))
      ),
      baselineMetricLabel: "Total Beban Terpetakan (COGS+OPEX+Bunga)",
      baselineValueIdr: snapshot.cogsIdr + snapshot.opexIdr + snapshot.interestExpenseIdr,
      projectedAnalyticalDeltaIdr: importCogsDelta + energyCogsDelta + wageOpexDelta + logisticsDelta + interestDelta,
      projectionLayer: "analytical_projection",
      compatibilityStatus: "Ready (Read-Only Mapping)",
      writeProtection: "Skema Chart of Accounts tidak dimodifikasi",
      analyticalNote: `${snapshot.coaAccounts.length} akun COA perusahaan telah terikat ke driver makro spesifik.`,
    },
    {
      domain: "Cost Center",
      sourceEntity: "gl_snapshots (payroll & logistics breakdown)",
      linkedCoaCodes: findCoa(["opex"]),
      linkedMacroDrivers: ["IDN_WAGE_GROWTH", "CMDTY_BRENT"],
      baselineMetricLabel: "Biaya Operasional Pusat Biaya (OPEX)",
      baselineValueIdr: snapshot.opexIdr,
      projectedAnalyticalDeltaIdr: wageOpexDelta + logisticsDelta,
      projectionLayer: "analytical_projection",
      compatibilityStatus: "Ready (Read-Only Mapping)",
      writeProtection: "Alokasi pusat biaya aktual tidak diubah",
      analyticalNote: "Memproyeksikan tekanan pusat biaya pabrik, logistik, dan SDM terhadap OPEX.",
    },
    {
      domain: "Product Costing",
      sourceEntity: "gl_snapshots + company_economic_exposures",
      linkedCoaCodes: findCoa(["cogs"]),
      linkedMacroDrivers: ["FX_USD_IDR", "CMDTY_BRENT", "IDN_PPI_YOY"],
      baselineMetricLabel: "Harga Pokok Penjualan (COGS)",
      baselineValueIdr: snapshot.cogsIdr,
      projectedAnalyticalDeltaIdr: importCogsDelta + energyCogsDelta,
      projectionLayer: "analytical_projection",
      compatibilityStatus: "Ready (Read-Only Mapping)",
      writeProtection: "Standard cost bill-of-material aktual tetap terjaga",
      analyticalNote: `Mengukur eskalasi unit cost produk dari komponen impor (${snapshot.importCostSharePct}%) dan energi (${snapshot.energyShareOfCogsPct}%).`,
    },
    {
      domain: "Procurement",
      sourceEntity: "company_economic_exposures (import & energy share)",
      linkedCoaCodes: findCoa(["cogs"]),
      linkedMacroDrivers: ["FX_USD_IDR", "CMDTY_BRENT", "CMDTY_COAL", "CMDTY_CPO"],
      baselineMetricLabel: "Estimasi Belanja Bahan Baku Impor",
      baselineValueIdr: Math.round(snapshot.cogsIdr * (snapshot.importCostSharePct / 100)),
      projectedAnalyticalDeltaIdr: importCogsDelta,
      projectionLayer: "analytical_projection",
      compatibilityStatus: "Ready (Read-Only Mapping)",
      writeProtection: "PO dan kontrak pengadaan tidak diubah otomatis",
      analyticalNote: "Menghitung selisih harga pembelian (Purchase Price Variance) akibat pergerakan kurs dan komoditas.",
    },
    {
      domain: "Supplier",
      sourceEntity: "company_economic_exposures + economic_indicators (PPI/FX)",
      linkedCoaCodes: findCoa(["cogs"]),
      linkedMacroDrivers: ["FX_CNY_IDR", "FX_USD_IDR", "IDN_PPI_YOY"],
      baselineMetricLabel: "Eksposur Pemasok Lintas Mata Uang",
      baselineValueIdr: Math.round(snapshot.cogsIdr * (snapshot.importCostSharePct / 100)),
      projectedAnalyticalDeltaIdr: Math.round(importCogsDelta * 0.85),
      projectionLayer: "analytical_projection",
      compatibilityStatus: "Ready (Read-Only Mapping)",
      writeProtection: "Master data vendor dan termin kontrak tidak diubah",
      analyticalNote: "Menilai risiko indeksasi harga pemasok impor berbasis USD/IDR dan CNY/IDR.",
    },
    {
      domain: "Inventory",
      sourceEntity: "gl_snapshots (working_capital_idr proxy)",
      linkedCoaCodes: findCoa(["cogs", "working_capital"]),
      linkedMacroDrivers: ["FX_USD_IDR", "IDN_CPI_YOY"],
      baselineMetricLabel: "Basis Nilai Persediaan Analitik",
      baselineValueIdr: inventoryValBase,
      projectedAnalyticalDeltaIdr: inventoryDelta,
      projectionLayer: "analytical_projection",
      compatibilityStatus: "Ready (Read-Only Mapping)",
      writeProtection: "Valuasi persediaan akuntansi (FIFO/Average) tidak disentuh",
      analyticalNote: "Memetakan kebutuhan tambahan modal kerja untuk penggantian stok pada harga baru.",
    },
    {
      domain: "Budget",
      sourceEntity: "gl_snapshots (layer: approved_forecast)",
      linkedCoaCodes: snapshot.coaAccounts.map((a) => a.accountCode),
      linkedMacroDrivers: ["IDN_CPI_YOY", "IDN_GDP_YOY", "IDN_BI_RATE"],
      baselineMetricLabel: "Pendapatan Budget Disetujui (RKAP)",
      baselineValueIdr: snapshot.revenueIdr,
      projectedAnalyticalDeltaIdr: revDelta,
      projectionLayer: "analytical_projection",
      compatibilityStatus: "Ready (Read-Only Mapping)",
      writeProtection: "Approved budget terkunci dan tidak pernah ditimpa",
      analyticalNote: "Mengukur deviasi antara realisasi makro terkini terhadap asumsi penyusunan RKAP.",
    },
    {
      domain: "Forecast",
      sourceEntity: "financial_impact_runs (layer: simulation)",
      linkedCoaCodes: snapshot.coaAccounts.map((a) => a.accountCode),
      linkedMacroDrivers: ["IDN_GDP_YOY", "FX_USD_IDR", "IDN_BI_RATE"],
      baselineMetricLabel: "EBITDA Baseline Sebelum Shock",
      baselineValueIdr: snapshot.revenueIdr - snapshot.cogsIdr - snapshot.opexIdr,
      projectedAnalyticalDeltaIdr:
        revDelta - (importCogsDelta + energyCogsDelta + wageOpexDelta + logisticsDelta),
      projectionLayer: "analytical_projection",
      compatibilityStatus: "Ready (Read-Only Mapping)",
      writeProtection: "Tersimpan pada lapisan simulasi terpisah",
      analyticalNote: "Menyediakan rolling projection analitik untuk peninjauan manajemen kuartalan.",
    },
    {
      domain: "Treasury",
      sourceEntity: "companies + company_economic_exposures (debt & FX hedge)",
      linkedCoaCodes: findCoa(["interest", "debt"]),
      linkedMacroDrivers: ["IDN_BI_RATE", "IDN_SBN_10Y", "FX_USD_IDR"],
      baselineMetricLabel: "Utang Berbunga Mengambang & Valas",
      baselineValueIdr: snapshot.floatingRateDebtIdr + snapshot.usdDebtIdrEq,
      projectedAnalyticalDeltaIdr:
        interestDelta + Math.round(snapshot.usdDebtIdrEq * (1 - snapshot.fxHedgeRatioPct / 100) * (macroShocks.fxDeltaPct / 100)),
      projectionLayer: "analytical_projection",
      compatibilityStatus: "Ready (Read-Only Mapping)",
      writeProtection: "Instruksi pembayaran & transaksi derivatif treasury tetap manual",
      analyticalNote: `Mengukur dampak kenaikan suku bunga terhadap Rp ${(snapshot.floatingRateDebtIdr / 1e9).toFixed(0)}M utang floating dan revaluasi utang USD.`,
    },
    {
      domain: "AP",
      sourceEntity: "gl_snapshots (cogs trade payable proxy)",
      linkedCoaCodes: findCoa(["cogs"]),
      linkedMacroDrivers: ["FX_USD_IDR", "IDN_BI_RATE"],
      baselineMetricLabel: "Estimasi Saldo Utang Usaha (AP)",
      baselineValueIdr: apBase,
      projectedAnalyticalDeltaIdr: Math.round(apBase * (snapshot.importCostSharePct / 100) * (macroShocks.fxDeltaPct / 100)),
      projectionLayer: "analytical_projection",
      compatibilityStatus: "Ready (Read-Only Mapping)",
      writeProtection: "Buku pembantu utang (AP subledger) tidak dimodifikasi",
      analyticalNote: "Mengukur risiko selisih kurs pada utang pemasok impor berjangka pendek.",
    },
    {
      domain: "AR",
      sourceEntity: "gl_snapshots (revenue receivable proxy)",
      linkedCoaCodes: findCoa(["revenue"]),
      linkedMacroDrivers: ["IDN_GDP_YOY", "IDN_BI_RATE", "IDN_UNEMPLOYMENT"],
      baselineMetricLabel: "Estimasi Saldo Piutang Usaha (AR)",
      baselineValueIdr: arBase,
      projectedAnalyticalDeltaIdr: Math.round(arBase * (macroShocks.gdpDeltaPp / 100)),
      projectionLayer: "analytical_projection",
      compatibilityStatus: "Ready (Read-Only Mapping)",
      writeProtection: "Buku pembantu piutang (AR subledger) tidak dimodifikasi",
      analyticalNote: "Menilai risiko perpanjangan hari penagihan (DSO) saat pertumbuhan PDB melambat dan suku bunga kredit tinggi.",
    },
    {
      domain: "Cash Flow",
      sourceEntity: "gl_snapshots (operating_cash_flow_idr)",
      linkedCoaCodes: snapshot.coaAccounts.map((a) => a.accountCode),
      linkedMacroDrivers: ["IDN_GDP_YOY", "FX_USD_IDR", "IDN_BI_RATE", "CMDTY_BRENT"],
      baselineMetricLabel: "Operating Cash Flow (OCF) Aktual",
      baselineValueIdr: snapshot.operatingCashFlowIdr,
      projectedAnalyticalDeltaIdr: netOcfDelta,
      projectionLayer: "analytical_projection",
      compatibilityStatus: "Ready (Read-Only Mapping)",
      writeProtection: "Arus kas aktual dan mutasi rekening bank tidak pernah diubah",
      analyticalNote: "Menggabungkan transmisi margin operasi dan beban bunga ke ketahanan arus kas bersih.",
    },
  ];

  return {
    companyId: snapshot.companyId,
    companyName: snapshot.companyName,
    basePeriod: snapshot.period,
    readOnlyGuarantee: {
      mutatesActualGl: false,
      postsJournalEntry: false,
      altersApprovedBudget: false,
      storageLayer: "analytical_projection",
    },
    domains,
  };
}
