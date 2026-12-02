import {
  EvaluatedCrossModuleLink,
  UniversalEconomicAnalysis,
} from "./phase3DomainAnalytics";

export interface CompanyNarrativeContext {
  companyName: string;
  industry: string;
  annualRevenueIdr: number;
  ebitdaIdr: number;
  ebitdaMarginPct: number;
  cogsIdr: number;
  opexIdr: number;
  interestExpenseIdr: number;
  workingCapitalIdr: number;
  operatingCashFlowIdr: number;
  importCostSharePct: number;
  fxHedgeRatioPct: number;
  energyShareOfCogsPct: number;
  laborShareOfOpexPct: number;
  floatingRateDebtIdr: number;
}

export interface NarrativeSectionBlock {
  sectionCode: "A" | "B" | "C" | "D" | "E" | "F" | "G" | "H" | "I" | "J";
  heading: string;
  body: string;
  bullets?: string[];
}

export interface StructuredNarrativeReport {
  moduleId: string;
  moduleName: string;
  language: "id";
  generatedAt: string;
  materialityStatus: string;
  sections: NarrativeSectionBlock[];
  evidenceTable: Array<{
    indicatorCode: string;
    source: string;
    period: string;
    valueWithUnit: string;
    formulaOrRule: string;
  }>;
}

function fmtNum(val: number | null | undefined, decimals = 2): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return "—";
  return val.toLocaleString("id-ID", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function fmtIdrBillion(val: number): string {
  const b = val / 1_000_000_000;
  const sign = b >= 0 ? "" : "-";
  return `${sign}Rp ${Math.abs(b).toLocaleString("id-ID", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })} Miliar`;
}

/**
 * Reusable Narrative Intelligence Engine (Phase 3 Section 7)
 * Menghasilkan narasi 10-bagian (A–J) dalam bahasa Indonesia profesional, spesifik,
 * berlandaskan angka observasi nyata & eksposur perusahaan tanpa kalimat klise.
 */
export function generateModuleNarrative(params: {
  analysis: UniversalEconomicAnalysis;
  company?: CompanyNarrativeContext;
  crossLinks: EvaluatedCrossModuleLink[];
  sourceAttribution: string;
  dataQualityScore?: number;
}): StructuredNarrativeReport {
  const { analysis, company, crossLinks, sourceAttribution, dataQualityScore } = params;
  const l1 = analysis.level1Descriptive;
  const l2 = analysis.level2Diagnostic;
  const l3 = analysis.level3Predictive;
  const l4 = analysis.level4Prescriptive;
  const l5 = analysis.level5Strategic;

  const latestStr = l1.latestValue !== null ? `${fmtNum(l1.latestValue)} ${l1.unit}` : "belum tersedia";
  const prevStr = l1.previousValue !== null ? `${fmtNum(l1.previousValue)} ${l1.unit}` : "belum tersedia";
  const avgStr = l1.historicalAverage !== null ? `${fmtNum(l1.historicalAverage)} ${l1.unit}` : "—";
  const deltaSigned =
    l1.absoluteChange !== null
      ? `${l1.absoluteChange >= 0 ? "+" : ""}${fmtNum(l1.absoluteChange)} ${l1.unit}`
      : "—";

  const compName = company?.companyName ?? "Perusahaan";

  // Section A: EXECUTIVE SUMMARY
  const execSummary =
    l1.latestValue !== null
      ? `Indikator utama ${l1.indicatorName} (${l1.indicatorCode}) pada periode ${l1.latestDate} berada di level ${latestStr}, berubah ${deltaSigned} dibandingkan periode sebelumnya (${prevStr}). Tingkat materialitas perubahan diklasifikasikan sebagai ${l1.materialityLevel}, dengan posisi berada di persentil ${fmtNum(l1.currentPositionInRangePct, 0)}% dari rentang historis (${fmtNum(l1.historicalMin)}–${fmtNum(l1.historicalMax)} ${l1.unit}). Bagi ${compName}, pergerakan ini langsung memengaruhi perencanaan biaya pengadaan, penentuan harga jual, dan pengelolaan likuiditas jangka pendek.`
      : `Data observasi terbaru untuk ${l1.indicatorName} (${l1.indicatorCode}) belum memadai untuk menyusun ringkasan kuantitatif. Pastikan sinkronisasi data dari ${sourceAttribution} telah dijalankan.`;

  // Section B: WHAT HAPPENED
  const yoyText =
    l1.yoyChange !== null ? `Perubahan tahunan (YoY) tercatat ${l1.yoyChange >= 0 ? "+" : ""}${fmtNum(l1.yoyChange)}. ` : "";
  const momText =
    l1.momChange !== null ? `Perubahan bulanan (MoM) sebesar ${l1.momChange >= 0 ? "+" : ""}${fmtNum(l1.momChange)}. ` : "";
  const qoqText =
    l1.qoqChange !== null ? `Perubahan kuartalan (QoQ) sebesar ${l1.qoqChange >= 0 ? "+" : ""}${fmtNum(l1.qoqChange)}. ` : "";
  const cagrText =
    l1.cagrApplicable && l1.cagrPct !== null
      ? `Pertumbuhan majemuk tahunan (CAGR) historis mencapai ${fmtNum(l1.cagrPct)}% per tahun.`
      : `Transformasi persentase pertumbuhan majemuk tidak diterapkan karena ${l1.transformationRule}`;

  const whatHappened = `Pada ${l1.latestDate ?? "periode terbaru"}, ${l1.indicatorCode} bergerak dari ${prevStr} menjadi ${latestStr} (perubahan absolut ${deltaSigned}${l1.percentageChange !== null ? `, atau ${l1.percentageChange >= 0 ? "+" : ""}${fmtNum(l1.percentageChange)}%` : ""}). ${yoyText}${momText}${qoqText}Rata-rata historis selama ${l1.observationCount} observasi adalah ${avgStr} dengan tren jangka menengah berarah "${l1.historicalTrend}". ${cagrText}`;

  // Section C: WHY IT HAPPENED
  const topCorr = l2.correlations[0];
  const corrSentence = topCorr
    ? `Secara statistik, ${topCorr.indicatorA} menunjukkan ${topCorr.strengthLabel.toLowerCase()} dengan ${topCorr.indicatorB} (r = ${fmtNum(topCorr.pearsonR, 2)}, n = ${topCorr.sampleSize}); namun hubungan statistik ini diperlakukan sebagai korelasi empiris dan bukan bukti sebab-akibat tunggal.`
    : "";
  const whyItHappened = `${l2.temporaryVsStructuralNote} ${l2.seasonalAndBaseEffectNote} ${corrSentence}`.trim();

  // Section D: WHAT IT MEANS
  const primaryLink = crossLinks[0];
  const whatItMeans = primaryLink
    ? `Secara ekonomi, perubahan pada ${l1.indicatorCode} mengalir melalui jalur "${primaryLink.businessChain}" (${primaryLink.causalLabel}). ${primaryLink.transmissionLogic} Jika kontrak pengadaan bahan baku atau pinjaman perusahaan memiliki klausul penyesuaian indeks, tekanan biaya atau beban pendanaan akan terealisasi dengan jeda sekitar ${primaryLink.lagPeriods} periode.`
    : `Pergerakan ${l1.indicatorCode} ke ${latestStr} menandakan perlunya kalibrasi ulang asumsi biaya dan daya beli pada unit operasional terkait agar margin tidak tergerus secara diam-diam.`;

  // Section E: WHAT MAY HAPPEN NEXT
  const pLast = l3.baselineProjection[l3.baselineProjection.length - 1];
  const whatMayHappenNext = pLast
    ? `Berdasarkan ${l3.estimateLabel}, proyeksi baseline 3 periode ke depan mengarahkan ${l1.indicatorCode} ke kisaran ${fmtNum(pLast.projectedValue)} ${l1.unit} (pita ketidakpastian ${fmtNum(pLast.lowerBand)}–${fmtNum(pLast.upperBand)} ${l1.unit}). Jika permintaan domestik melemah bersamaan dengan kenaikan biaya impor, perusahaan menghadapi risiko skenario downside berupa pelebaran tekanan biaya.`
    : `Outlook jangka pendek masih mengikuti tren historis dengan catatan perlunya pemantauan leading indicators secara bulanan.`;

  // Section F: FINANCIAL IMPLICATION
  let financialImplication =
    "Profil eksposur keuangan perusahaan belum terkalibrasi; silakan lengkapi profil eksposur di Module 12 untuk kuantifikasi dampak ke EBITDA dan arus kas.";
  let financialBullets: string[] = [];
  if (company) {
    const rev1Pct = company.annualRevenueIdr * 0.01;
    const fx5Cogs = company.cogsIdr * (company.importCostSharePct / 100) * (1 - company.fxHedgeRatioPct / 100) * 0.05;
    const rate100Bps = company.floatingRateDebtIdr * 0.01;
    const energy10Pct = company.cogsIdr * (company.energyShareOfCogsPct / 100) * 0.1;
    const wage1Pp = company.opexIdr * (company.laborShareOfOpexPct / 100) * 0.01;

    financialImplication = `Dengan pendapatan tahunan ${fmtIdrBillion(company.annualRevenueIdr)} dan margin EBITDA baseline ${fmtNum(company.ebitdaMarginPct, 1)}% (${fmtIdrBillion(company.ebitdaIdr)}), sensitivitas ${company.companyName} terhadap transmisi makro terukur pada jalur berikut (proyeksi analitik, tidak mengubah General Ledger aktual):`;
    financialBullets = [
      `Revenue: Setiap pergeseran permintaan sebesar 1% memengaruhi pendapatan sekitar ${fmtIdrBillion(rev1Pct)} sebelum pass-through harga.`,
      `COGS & Modal Kerja: Dengan porsi impor ${fmtNum(company.importCostSharePct, 1)}% dan rasio hedging ${fmtNum(company.fxHedgeRatioPct, 1)}%, pelemahan USD/IDR sebesar 5% berpotensi menambah beban COGS impor bersih sekitar ${fmtIdrBillion(fx5Cogs)} dan menaikkan nilai persediaan bahan baku.`,
      `Energi & OPEX: Kenaikan harga energi 10% menambah beban COGS energi sekitar ${fmtIdrBillion(energy10Pct)}, sedangkan kenaikan upah +1 pp di atas produktivitas menambah OPEX sekitar ${fmtIdrBillion(wage1Pp)}.`,
      `Financing Cost & Cash Flow: Pada porsi utang mengambang ${fmtIdrBillion(company.floatingRateDebtIdr)}, kenaikan suku bunga +100 bps menaikkan biaya bunga tahunan sekitar ${fmtIdrBillion(rate100Bps)} yang langsung mengurangi operating cash flow.`,
    ];
  }

  // Section G: RECOMMENDED ACTION
  const topActions = l4.slice(0, 5);
  const recommendedAction = `Manajemen disarankan mengeksekusi langkah terkoordinasi lintas fungsi sesuai pemicu (trigger) berikut:`;
  const actionBullets = topActions.map(
    (a) =>
      `[${a.priority} · ${a.role} · ${a.timeHorizon}] ${a.recommendedAction} (KPI: ${a.monitoringKpi}; Trigger: ${a.actionTrigger}).`
  );

  // Section H: STRATEGIC INSIGHT
  const strategicBullets = l5.slice(0, 4).map((s) => `${s.dimension}: ${s.assessment}`);
  const strategicInsight = `Dalam horizon 12–36 bulan, ${compName} perlu menyeimbangkan ketahanan struktur biaya dan fleksibilitas pendanaan agar mampu menjaga daya saing lintas siklus ekonomi:`;

  // Section I: ASSUMPTIONS & LIMITATIONS
  const dqNote =
    dataQualityScore !== undefined
      ? `Skor kualitas data indikator tercatat ${fmtNum(dataQualityScore, 1)}%. `
      : "";
  const assumptionsText = `${dqNote}Kesegaran data: ${l1.dataFreshnessLabel}. Status revisi: ${l1.revisionStatusLabel}. ${l3.confidenceNote} Seluruh proyeksi keuangan bersifat analitik (analytical projection) dan tidak memodifikasi pencatatan akuntansi aktual maupun anggaran yang sudah disetujui.`;

  // Section J: EVIDENCE
  const evidenceText = `Sumber utama: ${sourceAttribution}. Periode observasi terakhir: ${l1.latestDate ?? "—"}. Metode transformasi: ${l1.transformationRule}`;

  const sections: NarrativeSectionBlock[] = [
    { sectionCode: "A", heading: "A. EXECUTIVE SUMMARY", body: execSummary },
    { sectionCode: "B", heading: "B. WHAT HAPPENED", body: whatHappened },
    {
      sectionCode: "C",
      heading: "C. WHY IT HAPPENED",
      body: whyItHappened,
      bullets: [
        ...l2.epistemicSeparation.facts.map((f) => `Fakta: ${f}`),
        ...l2.epistemicSeparation.hypotheses.map((h) => `Hipotesis: ${h}`),
      ],
    },
    { sectionCode: "D", heading: "D. WHAT IT MEANS", body: whatItMeans },
    { sectionCode: "E", heading: "E. WHAT MAY HAPPEN NEXT", body: whatMayHappenNext },
    {
      sectionCode: "F",
      heading: "F. FINANCIAL IMPLICATION",
      body: financialImplication,
      bullets: financialBullets,
    },
    {
      sectionCode: "G",
      heading: "G. RECOMMENDED ACTION",
      body: recommendedAction,
      bullets: actionBullets,
    },
    {
      sectionCode: "H",
      heading: "H. STRATEGIC INSIGHT",
      body: strategicInsight,
      bullets: strategicBullets,
    },
    {
      sectionCode: "I",
      heading: "I. ASSUMPTIONS & LIMITATIONS",
      body: assumptionsText,
      bullets: l3.forecastAssumptions,
    },
    { sectionCode: "J", heading: "J. EVIDENCE", body: evidenceText },
  ];

  const evidenceTable = [
    {
      indicatorCode: l1.indicatorCode,
      source: sourceAttribution,
      period: l1.latestDate ?? "—",
      valueWithUnit: latestStr,
      formulaOrRule: l1.transformationRule,
    },
    ...crossLinks.slice(0, 3).map((link) => ({
      indicatorCode: `${link.fromIndicatorCode} → ${link.toIndicatorCode}`,
      source: link.evidenceReference,
      period: `Lag ${link.lagPeriods} periode`,
      valueWithUnit:
        link.empiricalCorrelation !== null
          ? `r = ${link.empiricalCorrelation.toFixed(2)} (${link.causalLabel})`
          : link.causalLabel,
      formulaOrRule: link.chainLabel,
    })),
  ];

  return {
    moduleId: analysis.moduleId,
    moduleName: analysis.moduleName,
    language: "id",
    generatedAt: new Date().toISOString(),
    materialityStatus: l1.materialityLevel,
    sections,
    evidenceTable,
  };
}

