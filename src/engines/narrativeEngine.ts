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

function sanitizeMacroActionText(text: string): string {
  return text
    .replace(/\b(EBITDA|COGS|OPEX|hedging|lindung nilai|General Ledger|GL|anggaran perusahaan|perusahaan|korporasi)\b/gi, "indikator makro")
    .trim();
}

/**
 * Reusable Macroeconomic Narrative Intelligence Engine
 * Menghasilkan narasi 10-bagian (A–J) murni makroekonomi dalam bahasa Indonesia
 * berbasis angka observasi resmi, dinamika siklus, dan transmisi antarindikator.
 */
export function generateModuleNarrative(params: {
  analysis: UniversalEconomicAnalysis;
  company?: CompanyNarrativeContext;
  crossLinks: EvaluatedCrossModuleLink[];
  sourceAttribution: string;
  dataQualityScore?: number;
}): StructuredNarrativeReport {
  const { analysis, crossLinks, sourceAttribution, dataQualityScore } = params;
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

  // Section A: EXECUTIVE SUMMARY
  const execSummary =
    l1.latestValue !== null
      ? `Indikator makro ${l1.indicatorName} (${l1.indicatorCode}) pada periode ${l1.latestDate} berada di level ${latestStr}, berubah ${deltaSigned} dibandingkan periode sebelumnya (${prevStr}). Tingkat materialitas perubahan diklasifikasikan sebagai ${l1.materialityLevel}, dengan posisi pada persentil ${fmtNum(l1.currentPositionInRangePct, 0)}% dari rentang historis (${fmtNum(l1.historicalMin)}–${fmtNum(l1.historicalMax)} ${l1.unit}). Perkembangan ini penting untuk memantau stabilitas harga, momentum pertumbuhan, dan keseimbangan eksternal.`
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
    ? `Secara makroekonomi, perubahan pada ${l1.indicatorCode} menjalar ke ${primaryLink.toIndicatorCode} (${primaryLink.causalLabel}). ${primaryLink.transmissionLogic} Penyesuaian indikator lanjutan umumnya terealisasi dengan jeda sekitar ${primaryLink.lagPeriods} periode tergantung elastisitas harga dan kondisi likuiditas domestik.`
    : `Pergerakan ${l1.indicatorCode} ke ${latestStr} mencerminkan dinamika keseimbangan permintaan agregat, tekanan penawaran, serta ekspektasi kebijakan moneter dan fiskal pada periode berjalan.`;

  // Section E: WHAT MAY HAPPEN NEXT
  const pLast = l3.baselineProjection[l3.baselineProjection.length - 1];
  const whatMayHappenNext = pLast
    ? `Berdasarkan ${l3.estimateLabel}, proyeksi baseline 3 periode ke depan mengarahkan ${l1.indicatorCode} ke kisaran ${fmtNum(pLast.projectedValue)} ${l1.unit} (pita ketidakpastian ${fmtNum(pLast.lowerBand)}–${fmtNum(pLast.upperBand)} ${l1.unit}). Jika permintaan global melambat bersamaan dengan tekanan inflasi eksternal, skenario downside dapat menggeser indikator keluar dari koridor baseline.`
    : `Outlook jangka pendek masih mengikuti tren historis dengan catatan perlunya pemantauan indikator pendahulu (leading indicators) secara berkala.`;

  // Section F: MACROECONOMIC IMPLICATION
  const macroImplication = `Implikasi pergerakan ${l1.indicatorName} (${l1.indicatorCode}) terhadap lanskap makroekonomi nasional dan global tercermin pada empat kanal transmisi utama:`;
  const macroBullets = [
    `Inflasi & Daya Beli: Perubahan pada ${l1.indicatorCode} berpotensi menggeser ekspektasi inflasi produsen (PPI) dan konsumen (IHK) serta memengaruhi konsumsi rumah tangga riil.`,
    `Suku Bunga & Likuiditas: Arah data ini menjadi bahan kalibrasi respons kebijakan suku bunga acuan, imbal hasil obligasi pemerintah, dan pertumbuhan kredit perbankan.`,
    `Nilai Tukar & Keseimbangan Eksternal: Pergeseran diferensial makro dan selera risiko global memengaruhi arus modal portofolio, tekanan USD/IDR, dan ketahanan neraca perdagangan.`,
    `Pertumbuhan & Sektor Riil: Momentum indikator turut membentuk prospek ekspansi PDB riil, indeks manufaktur (PMI), dan stabilitas pasar tenaga kerja.`,
  ];

  // Section G: MONITORING & POLICY SIGNALS
  const topActions = l4.slice(0, 4);
  const recommendedAction = `Pemantauan makroekonomi difokuskan pada sinyal indikator berikut beserta ambang evaluasi (trigger):`;
  const actionBullets =
    topActions.length > 0
      ? topActions.map(
          (a) =>
            `[${a.priority} · ${a.timeHorizon}] Pantau ${a.monitoringKpi} — pemicu evaluasi: ${sanitizeMacroActionText(a.actionTrigger)}.`
        )
      : [
          `[MEDIUM · 1–3 Bulan] Evaluasi rilis bulanan ${l1.indicatorCode} terhadap rata-rata historis (${avgStr}) dan konsensus pasar.`,
          `[MEDIUM · 3–6 Bulan] Lacak transmisi lanjutan ke inflasi inti, nilai tukar USD/IDR, dan selisih imbal hasil obligasi.`,
        ];

  // Section H: STRATEGIC OUTLOOK
  const strategicBullets = l5
    .slice(0, 4)
    .map((s) => `${s.dimension}: ${sanitizeMacroActionText(s.assessment)}`);
  const strategicInsight = `Dalam horizon 12–36 bulan, dinamika ${l1.indicatorName} perlu dibaca dalam konteks siklus ekonomi dan arah kebijakan makro:`;

  // Section I: ASSUMPTIONS & LIMITATIONS
  const dqNote =
    dataQualityScore !== undefined
      ? `Skor kualitas data indikator tercatat ${fmtNum(dataQualityScore, 1)}%. `
      : "";
  const assumptionsText = `${dqNote}Kesegaran data: ${l1.dataFreshnessLabel}. Status revisi: ${l1.revisionStatusLabel}. ${l3.confidenceNote} Seluruh proyeksi bersifat estimasi statistik berbasis data historis resmi yang tersedia.`;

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
      heading: "F. MACROECONOMIC IMPLICATION",
      body: macroImplication,
      bullets: macroBullets,
    },
    {
      sectionCode: "G",
      heading: "G. MONITORING & POLICY SIGNALS",
      body: recommendedAction,
      bullets: actionBullets,
    },
    {
      sectionCode: "H",
      heading: "H. STRATEGIC OUTLOOK",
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
