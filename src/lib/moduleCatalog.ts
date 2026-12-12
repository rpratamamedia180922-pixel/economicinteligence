import { Permission } from "./rbac";
import { NavSectionId } from "../store/useAppStore";

export type UnifiedHubId =
  | "executive_overview"
  | "logical_flow"
  | "data_hub"
  | "macro_hub"
  | "analytics_hub"
  | "forecasting_hub"
  | "scenario_impact_hub"
  | "risk_radar"
  | "ai_research_hub"
  | "governance_hub";

export interface SubModuleDescriptor {
  id: NavSectionId;
  labelId: string;
  labelEn: string;
  taglineId: string;
  taglineEn: string;
  mergedLegacyNames?: string[];
}

export interface UnifiedHubDescriptor {
  id: UnifiedHubId;
  stageNumber: number;
  groupId: string;
  groupEn: string;
  titleId: string;
  titleEn: string;
  shortDescId: string;
  shortDescEn: string;
  persuasiveStoryId: string;
  persuasiveStoryEn: string;
  businessValueId: string;
  businessValueEn: string;
  inputsFrom: UnifiedHubId[];
  outputsTo: UnifiedHubId[];
  requiredPermission?: Permission;
  accentHex: string;
  subModules: SubModuleDescriptor[];
  mergedCountNoteId?: string;
  mergedCountNoteEn?: string;
}

export interface ConsolidationRecord {
  unifiedHubId: UnifiedHubId;
  unifiedHubNameId: string;
  unifiedHubNameEn: string;
  legacyModules: string[];
  reasonId: string;
  reasonEn: string;
}

export interface LogicalFlowStage {
  step: number;
  code: string;
  titleId: string;
  titleEn: string;
  questionId: string;
  questionEn: string;
  explanationId: string;
  explanationEn: string;
  hubIds: UnifiedHubId[];
  accentHex: string;
  outputsId: string[];
  outputsEn: string[];
}

export const UNIFIED_HUBS: UnifiedHubDescriptor[] = [
  {
    id: "executive_overview",
    stageNumber: 1,
    groupId: "KOMANDO & ALUR SISTEM",
    groupEn: "COMMAND & ARCHITECTURE",
    titleId: "Ringkasan Eksekutif",
    titleEn: "Executive Overview",
    shortDescId: "Kokpit utama makroekonomi & kesehatan finansial perusahaan dalam satu layar.",
    shortDescEn: "Primary macroeconomic & corporate financial cockpit on a single screen.",
    persuasiveStoryId:
      "Mulai hari Anda dari sini. Dalam satu pandangan yang jernih, Anda langsung menangkap denyut nadi ekonomi Indonesia dan global—mulai dari inflasi, BI Rate, kurs USD/IDR, hingga PDB—yang langsung disejajarkan dengan kinerja pendapatan, margin EBITDA, dan struktur utang perusahaan Anda.",
    persuasiveStoryEn:
      "Start your morning here. In one clear view, capture the pulse of Indonesia and global macroeconomics—inflation, policy rate, USD/IDR, and GDP—aligned side-by-side with your company's revenue, EBITDA margin, and debt baseline.",
    businessValueId: "Mengubah puluhan angka makro menjadi kejelasan arah strategis dalam kurang dari 60 detik.",
    businessValueEn: "Turns dozens of macro numbers into executive strategic clarity in under 60 seconds.",
    inputsFrom: ["data_hub", "macro_hub"],
    outputsTo: ["logical_flow", "forecasting_hub", "scenario_impact_hub", "risk_radar"],
    accentHex: "#FCD535",
    subModules: [
      {
        id: "executive_overview",
        labelId: "Kokpit Makro & Keuangan",
        labelEn: "Macro & Finance Cockpit",
        taglineId: "KPI utama, grafik tren historis, matriks korelasi, dan profil baseline P&L perusahaan.",
        taglineEn: "Headline KPIs, historical trend chart, correlation matrix, and baseline P&L snapshot.",
      },
    ],
  },
  {
    id: "logical_flow",
    stageNumber: 1,
    groupId: "KOMANDO & ALUR SISTEM",
    groupEn: "COMMAND & ARCHITECTURE",
    titleId: "Alur Logika & Peta Modul",
    titleEn: "Logical Flow & Blueprint",
    shortDescId: "Diagram alur berpikir sistem, panduan modul mengalir, dan katalog Design Token.",
    shortDescEn: "Interactive system logical thinking diagrams, module guide, and Design Token catalog.",
    persuasiveStoryId:
      "Bingung harus mulai dari mana atau bagaimana satu modul memberi makan modul lainnya? Halaman ini memetakan seluruh alur berpikir logis aplikasi—dari data mentah bank sentral hingga keputusan keuangan eksekutif—lengkap dengan diagram interaktif yang bisa Anda klik untuk langsung melompat ke modul terkait.",
    persuasiveStoryEn:
      "Want to see how every piece fits together? This blueprint maps the complete logical thinking flow—from raw central bank feeds to boardroom financial decisions—with interactive clickable diagrams and live Design Tokens.",
    businessValueId: "Menyatukan cara pandang tim keuangan, ekonom, dan manajemen dalam satu peta kerja yang transparan.",
    businessValueEn: "Aligns finance, economics, and leadership teams around one transparent decision pipeline.",
    inputsFrom: ["executive_overview"],
    outputsTo: ["data_hub", "macro_hub", "analytics_hub", "forecasting_hub", "scenario_impact_hub", "governance_hub"],
    accentHex: "#3B82F6",
    subModules: [
      {
        id: "logical_flow",
        labelId: "Diagram Alur & Peta Konsolidasi",
        labelEn: "Flow Diagram & Consolidation Map",
        taglineId: "Visualisasi alur berpikir 6 tahap, diagram Sankey aliran data, panduan modul, dan Design Tokens.",
        taglineEn: "6-stage logical thinking diagram, Sankey data flow, module narrative guide, and Design Tokens.",
      },
    ],
  },
  {
    id: "data_hub",
    stageNumber: 2,
    groupId: "DATA & INTELIJEN MAKRO",
    groupEn: "DATA & MACRO INTELLIGENCE",
    titleId: "Pusat Data & Sumber",
    titleEn: "Data & Sources Hub",
    shortDescId: "Satu gerbang untuk katalog indikator, sinkronisasi API resmi, unggah data, dan audit kualitas.",
    shortDescEn: "Single hub for indicator catalog, official API sync, CSV/XLSX ingestion, and data quality audits.",
    persuasiveStoryId:
      "Keputusan yang tajam selalu lahir dari data yang bersih. Di sini kami menyatukan penjelajah indikator dan manajemen konektor sumber resmi (BI, BPS, Kemenkeu, World Bank, ECB, FRED) agar Anda bisa menarik pembaruan otomatis, mengunggah data internal CSV/XLSX, serta memantau skor kualitas dan histori revisi tanpa berpindah-pindah menu.",
    persuasiveStoryEn:
      "Sharp decisions require trustworthy data. We unified the indicator explorer and official connector registry (BI, BPS, World Bank, ECB, FRED) so you can sync feeds, upload CSV/XLSX observations, and audit quality scores in one place.",
    businessValueId: "Menghilangkan duplikasi antara Pusat Data dan Sumber Data, menjamin 100% integritas input untuk seluruh mesin analitik.",
    businessValueEn: "Eliminates duplication between Data Center and Data Sources while guaranteeing clean inputs downstream.",
    inputsFrom: ["logical_flow"],
    outputsTo: ["macro_hub", "analytics_hub", "forecasting_hub"],
    accentHex: "#0ECB81",
    mergedCountNoteId: "Menggabungkan 2 menu sebelumnya: Economic Data Center + Data Sources",
    mergedCountNoteEn: "Consolidated 2 legacy views: Economic Data Center + Data Sources",
    subModules: [
      {
        id: "data_center",
        labelId: "Penjelajah Indikator & Kualitas",
        labelEn: "Indicator Explorer & Quality",
        taglineId: "Cari seri waktu makro, unggah observasi CSV/manual, cek kelengkapan & outlier, dan kelola master data.",
        taglineEn: "Explore macro time series, upload CSV/manual updates, inspect data quality, and manage master data.",
      },
      {
        id: "data_sources",
        labelId: "Konektor Sumber Resmi (API)",
        labelEn: "Official API Connectors",
        taglineId: "Pantau status koneksi BI, BPS, World Bank, ECB, FRED dan jalankan sinkronisasi otomatis.",
        taglineEn: "Monitor BI, BPS, World Bank, ECB, FRED connections and trigger live official sync.",
      },
    ],
  },
  {
    id: "macro_hub",
    stageNumber: 3,
    groupId: "DATA & INTELIJEN MAKRO",
    groupEn: "DATA & MACRO INTELLIGENCE",
    titleId: "Intelijen Sektor Makro",
    titleEn: "Macro Sector Intelligence",
    shortDescId: "Radar 8 sektor ekonomi (Inflasi, Suku Bunga, FX, Komoditas, PDB, Tenaga Kerja, Industri & Global).",
    shortDescEn: "Unified 8-sector macro radar covering Inflation, Rates, FX, Commodities, GDP, Labor, Industry & Global.",
    persuasiveStoryId:
      "Alih-alih membuka 10 menu terpisah yang tumpang tindih, seluruh radar sektoral kini mengalir rapi dalam satu ruang kerja bertab. Dari tekanan harga bahan baku dan kurva imbal hasil obligasi, hingga perbandingan ekonomi antarnegara dan benchmark industri—semuanya tersaji dengan kalkulator sensitivitas langsung bagi bisnis Anda.",
    persuasiveStoryEn:
      "Instead of juggling 10 overlapping sidebar links, every macro sector flows seamlessly inside one tabbed workspace—from inflation and yield curves to industry benchmarks and cross-country global comparisons.",
    businessValueId: "Mempercepat pembacaan sinyal lintas sektor dan langsung menghubungkannya ke struktur biaya serta pendapatan perusahaan.",
    businessValueEn: "Accelerates cross-sector signal reading and directly connects macro trends to corporate cost & revenue drivers.",
    inputsFrom: ["data_hub"],
    outputsTo: ["analytics_hub", "scenario_impact_hub", "risk_radar"],
    accentHex: "#FCD535",
    mergedCountNoteId: "Menggabungkan 10 menu sebelumnya: 8 sektor makro + Industry Research + Country Comparison",
    mergedCountNoteEn: "Consolidated 10 legacy views: 8 macro sectors + Industry Research + Country Comparison",
    subModules: [
      {
        id: "inflation",
        labelId: "Inflasi & Daya Beli",
        labelEn: "Inflation & Purchasing Power",
        taglineId: "Pantau IHK, inflasi inti, pangan, PPI produsen, serta hitung indeks inflasi internal perusahaan.",
        taglineEn: "Track headline/core/food CPI, PPI, and compute your custom corporate inflation index.",
      },
      {
        id: "interest_rates",
        labelId: "Suku Bunga & Yield",
        labelEn: "Interest Rates & Yield",
        taglineId: "BI Rate, Fed Funds, kurva SBN, suku bunga riil Fisher, dan dampak terhadap utang berbunga mengambang.",
        taglineEn: "BI Rate, Fed Funds, sovereign yields, Fisher real rate, and floating-debt interest sensitivity.",
      },
      {
        id: "fx_intelligence",
        labelId: "Kurs & Eksposur FX",
        labelEn: "FX & Currency Exposure",
        taglineId: "Spot USD/IDR, kurs silang utama, volatilitas tahunan, serta simulasi rasio lindung nilai (hedging).",
        taglineEn: "USD/IDR spot, major cross rates, annualized volatility, and hedging coverage simulation.",
      },
      {
        id: "commodities",
        labelId: "Komoditas & Energi",
        labelEn: "Commodity & Energy",
        taglineId: "Minyak Brent, batu bara, CPO, emas, tembaga dan transmisinya ke biaya logistik serta HPP.",
        taglineEn: "Brent oil, coal, CPO, gold, copper and their transmission into COGS and logistics cost.",
      },
      {
        id: "gdp_growth",
        labelId: "PDB & Pertumbuhan",
        labelEn: "GDP & Growth",
        taglineId: "Pertumbuhan PDB riil, konsumsi rumah tangga, investasi PMTB, dan elastisitas permintaan pasar.",
        taglineEn: "Real GDP growth, household consumption, investment, and market demand elasticity.",
      },
      {
        id: "labor",
        labelId: "Tenaga Kerja & Upah",
        labelEn: "Labor & Wages",
        taglineId: "Tren pengangguran (TPT), pertumbuhan upah industri, dan proyeksi beban kompensasi karyawan.",
        taglineEn: "Unemployment trends, wage growth, and payroll cost pressure projections.",
      },
      {
        id: "industry",
        labelId: "Industri & Sektor",
        labelEn: "Industry & Sector",
        taglineId: "PMI manufaktur, kesehatan margin industri, dan posisi kompetitif sektor usaha Anda.",
        taglineEn: "Manufacturing PMI, sector margin pressure, and competitive positioning.",
      },
      {
        id: "p4_industry_research",
        labelId: "Riset Benchmark Industri",
        labelEn: "Industry Research Deep-Dive",
        taglineId: "Analisis mendalam elastisitas & benchmark antar-industri yang sebelumnya terpisah di menu lain.",
        taglineEn: "Deep cross-industry benchmark and elasticity research merged cleanly alongside Industry.",
        mergedLegacyNames: ["Industry Research (P4.08)"],
      },
      {
        id: "global_macro",
        labelId: "Makro Global",
        labelEn: "Global Macro",
        taglineId: "Dinamika ekonomi AS, Tiongkok, bank sentral global, dan jalur rambatan ke pasar domestik.",
        taglineEn: "US, China, and global central bank dynamics and contagion channels into Indonesia.",
      },
      {
        id: "p4_country_compare",
        labelId: "Komparasi Antarnegara",
        labelEn: "Country Comparison",
        taglineId: "Perbandingan indikator nominal & PPP lintas negara ASEAN dan negara maju dalam satu tabel visual.",
        taglineEn: "Nominal and PPP cross-country macroeconomic comparison across ASEAN and major economies.",
        mergedLegacyNames: ["Country Comparison (P4.07)"],
      },
    ],
  },
  {
    id: "analytics_hub",
    stageNumber: 4,
    groupId: "ANALITIK, PROYEKSI & KEPUTUSAN",
    groupEn: "ANALYTICS, FORECAST & DECISIONS",
    titleId: "Lab Analitik & Ekonometrika",
    titleEn: "Analytics & Econometrics Lab",
    shortDescId: "8 alat kuantitatif terpadu: 23 rumus indikator, korelasi, regresi, siklus, rezim & indikator kustom.",
    shortDescEn: "8 unified quantitative labs: 23 formulas, correlation, regression, cycles, regimes & custom indicators.",
    persuasiveStoryId:
      "Saat angka permukaan belum cukup menjawab pertanyaan 'mengapa?', masuklah ke laboratorium kuantitatif ini. Anda bisa menguji hubungan sebab-akibat antarvariabel dengan lag, mendeteksi apakah ekonomi sedang ekspansi atau perlambatan (Markov Regime), mengukur dampak kebijakan lewat Event Study, hingga meracik indikator komposit khusus perusahaan Anda.",
    persuasiveStoryEn:
      "When surface numbers aren't enough to answer 'why?', step into this quantitative lab. Test lagged relationships, detect expansion/slowdown regimes, run policy Event Studies, and build custom composite indicators.",
    businessValueId: "Menggantikan 8 menu analitik terpisah dengan alur laboratorium berurutan dari kalkulasi dasar hingga indikator komposit.",
    businessValueEn: "Replaces 8 scattered analytics items with a structured lab progression from formulas to custom composites.",
    inputsFrom: ["data_hub", "macro_hub"],
    outputsTo: ["forecasting_hub", "scenario_impact_hub", "ai_research_hub"],
    accentHex: "#2DBDB6",
    mergedCountNoteId: "Menggabungkan 8 menu sebelumnya: Analytics Overview + 7 sub-lab Ekonometrika P4",
    mergedCountNoteEn: "Consolidated 8 legacy views: Analytics Overview + 7 Econometric sub-labs",
    subModules: [
      {
        id: "analytics_overview",
        labelId: "Ikhtisar Analitik",
        labelEn: "Analytics Overview",
        taglineId: "Ringkasan status mesin kuantitatif, cakupan indikator, dan temuan statistik terkini.",
        taglineEn: "Summary of quantitative engine readiness, indicator coverage, and latest findings.",
      },
      {
        id: "p4_indicator_calc",
        labelId: "Kalkulator Indikator (23 Rumus)",
        labelEn: "Indicator Calculator",
        taglineId: "Transformasi YoY, MoM, CAGR, Fisher Real Rate, Z-Score, dan rebase indeks secara transparan.",
        taglineEn: "Transparent YoY, MoM, CAGR, Fisher Real Rate, Z-Score, and index rebasing calculations.",
      },
      {
        id: "p4_correlation",
        labelId: "Korelasi & Lag",
        labelEn: "Correlation & Lag",
        taglineId: "Uji korelasi Pearson/parsial dengan jeda waktu (lead-lag) untuk mendeteksi pemicu lebih awal.",
        taglineEn: "Pearson & partial lead-lag correlation testing to uncover leading drivers.",
      },
      {
        id: "p4_statistics",
        labelId: "Statistik & Regresi",
        labelEn: "Statistics & Regression",
        taglineId: "Distribusi statistik, uji stasioneritas, serta regresi multivariat OLS, Ridge, dan Quantile.",
        taglineEn: "Descriptive diagnostics, stationarity checks, and OLS/Ridge/Quantile regressions.",
      },
      {
        id: "p4_cycle",
        labelId: "Siklus Ekonomi",
        labelEn: "Economic Cycle",
        taglineId: "Identifikasi fase ekspansi, puncak, kontraksi, atau pemulihan berdasarkan filter siklus makro.",
        taglineEn: "Identify expansion, peak, contraction, or recovery phases across macro indicators.",
      },
      {
        id: "p4_regime",
        labelId: "Deteksi Rezim",
        labelEn: "Regime Detection",
        taglineId: "Deteksi pergeseran struktural dan rezim volatilitas tinggi/rendah menggunakan Markov Switching.",
        taglineEn: "Detect structural breaks and high/low volatility regimes using Markov Switching.",
      },
      {
        id: "p4_event_study",
        labelId: "Event Study",
        labelEn: "Event Study",
        taglineId: "Ukur dampak sebelum dan sesudah peristiwa penting (rapat BI, gejolak geopolitik, kebijakan fiskal).",
        taglineEn: "Measure pre- and post-event impact around central bank decisions and policy shocks.",
      },
      {
        id: "p4_custom_indicator",
        labelId: "Indikator Kustom",
        labelEn: "Custom Indicator Builder",
        taglineId: "Rancang indeks komposit internal (mis. Indeks Tekanan Biaya Perusahaan) dengan bobot & lag pilihan.",
        taglineEn: "Design bespoke composite indexes with custom component weights, lags, and normalization.",
      },
    ],
  },
  {
    id: "forecasting_hub",
    stageNumber: 4,
    groupId: "ANALITIK, PROYEKSI & KEPUTUSAN",
    groupEn: "ANALYTICS, FORECAST & DECISIONS",
    titleId: "Forecasting & Model",
    titleEn: "Forecasting & Models",
    shortDescId: "Proyeksi makro walk-forward (ARIMA, VAR, GARCH, ML, Ensemble) beserta tata kelola persetujuan model.",
    shortDescEn: "Walk-forward macro forecasting (ARIMA, VAR, GARCH, ML, Ensemble) paired with model governance.",
    persuasiveStoryId:
      "Melihat ke belakang saja tidak cukup untuk menyiapkan anggaran tahun depan. Di hub ini Anda menjalankan proyeksi multi-horizon lengkap dengan rentang ketidakpastian (P80/P95) yang diuji lewat expanding-window backtest tanpa kebocoran data—lalu langsung menyetujui atau memantau kelayakan modelnya di tab Tata Kelola.",
    persuasiveStoryEn:
      "Looking backward isn't enough to plan next year's budget. Run multi-horizon forecasts with P80/P95 confidence bands backed by zero-leakage walk-forward validation, then approve and govern model lifecycles in the companion tab.",
    businessValueId: "Menyatukan eksekusi proyeksi dan tata kelola model dalam satu kendali agar asumsi anggaran selalu tervalidasi.",
    businessValueEn: "Unifies forecast execution and model governance so budgeting assumptions stay rigorously validated.",
    inputsFrom: ["data_hub", "analytics_hub"],
    outputsTo: ["scenario_impact_hub", "governance_hub"],
    requiredPermission: "run_forecast",
    accentHex: "#FCD535",
    mergedCountNoteId: "Menggabungkan 2 menu sebelumnya: Forecasting & Nowcasting + Model Governance",
    mergedCountNoteEn: "Consolidated 2 legacy views: Forecasting & Nowcasting + Model Governance",
    subModules: [
      {
        id: "forecasting",
        labelId: "Proyeksi & Backtesting",
        labelEn: "Forecasting & Backtesting",
        taglineId: "Jalankan ARIMA, SARIMA, VAR, GARCH, State-Space, ML Ridge, atau Ensemble 4-Model dengan metrik RMSE/MAPE.",
        taglineEn: "Run ARIMA, SARIMA, VAR, GARCH, State-Space, ML Ridge, or 4-Model Ensemble with RMSE/MAPE metrics.",
      },
      {
        id: "model_governance",
        labelId: "Tata Kelola & Registry Model",
        labelEn: "Model Governance & Registry",
        taglineId: "Kelola status model (candidate, approved, deprecated) dan pantau jejak validasi historis.",
        taglineEn: "Approve or retire forecast models and review historical validation trails.",
      },
    ],
  },
  {
    id: "scenario_impact_hub",
    stageNumber: 5,
    groupId: "ANALITIK, PROYEKSI & KEPUTUSAN",
    groupEn: "ANALYTICS, FORECAST & DECISIONS",
    titleId: "Skenario & Dampak Keuangan",
    titleEn: "Scenarios & Financial Impact",
    shortDescId: "Stress test makro, 1.000 simulasi Monte Carlo, reverse stress test, dan transmisi langsung ke P&L.",
    shortDescEn: "Macro stress testing, 1,000-trial Monte Carlo, reverse stress thresholds, and P&L transmission.",
    persuasiveStoryId:
      "Inilah jembatan terpenting antara ekonomi makro dan laporan keuangan Anda. Uji skenario 'bagaimana jika Rupiah melemah 10% dan suku bunga naik 150 bps?' secara aman—tanpa pernah menyentuh General Ledger aktual—dan lihat dampaknya hingga ke Pendapatan, HPP, Beban Bunga, EBITDA, Arus Kas, serta titik impas krisis (Reverse Stress).",
    persuasiveStoryEn:
      "The vital bridge between macroeconomics and your financial statements. Safely test 'what if USD/IDR weakens 10% and rates climb 150 bps?'—fully isolated from actual GL records—down to Revenue, COGS, Interest, EBITDA, Cash Flow, and breakeven thresholds.",
    businessValueId: "Menyatukan 3 menu simulasi & transmisi yang sebelumnya terpisah agar CFO dan FP&A bekerja pada satu neraca simulasi utuh.",
    businessValueEn: "Unifies 3 overlapping scenario and transmission modules so CFOs and FP&A work on one reconciled simulation layer.",
    inputsFrom: ["macro_hub", "forecasting_hub"],
    outputsTo: ["risk_radar", "ai_research_hub", "governance_hub"],
    requiredPermission: "manage_scenarios",
    accentHex: "#0ECB81",
    mergedCountNoteId: "Menggabungkan 3 menu sebelumnya: Scenario & Stress Testing + Financial Impact Engine + Financial Transmission",
    mergedCountNoteEn: "Consolidated 3 legacy views: Scenario & Stress Testing + Financial Impact Engine + Financial Transmission",
    subModules: [
      {
        id: "scenarios",
        labelId: "Simulasi Skenario & Monte Carlo",
        labelEn: "Scenario & Monte Carlo",
        taglineId: "Preset krisis/optimis, guncangan kustom 6 variabel makro, distribusi 1.000 simulasi, dan Reverse Stress.",
        taglineEn: "Preset & custom 6-driver macro shocks, 1,000-trial Monte Carlo distribution, and Reverse Stress.",
      },
      {
        id: "financial_impact",
        labelId: "Dampak ke P&L & Cash Flow",
        labelEn: "P&L & Cash Flow Impact",
        taglineId: "Atribusi dampak makro ke Pendapatan, COGS, OPEX, Bunga, EBITDA & Laba Bersih dengan rekonsiliasi 0,00 IDR.",
        taglineEn: "Driver-by-driver attribution to Revenue, COGS, OPEX, Interest, EBITDA & Net Income with 0.00 IDR diff.",
      },
      {
        id: "p4_financial_transmission",
        labelId: "Peta Jalur Transmisi Makro",
        labelEn: "Macro Transmission Map",
        taglineId: "Telusuri rantai sebab-akibat transmisi variabel makro menuju eksposur pos keuangan perusahaan.",
        taglineEn: "Inspect causal transmission paths from macro shocks into corporate financial statement lines.",
        mergedLegacyNames: ["Financial Transmission (P4)"],
      },
    ],
  },
  {
    id: "risk_radar",
    stageNumber: 5,
    groupId: "ANALITIK, PROYEKSI & KEPUTUSAN",
    groupEn: "ANALYTICS, FORECAST & DECISIONS",
    titleId: "Radar Risiko Ekonomi",
    titleEn: "Economic Risk Radar",
    shortDescId: "Sistem peringatan dini ambang makro dan Risk Register dengan estimasi EBITDA-at-Risk.",
    shortDescEn: "Early warning macro threshold alerts and corporate Risk Register with EBITDA-at-Risk tracking.",
    persuasiveStoryId:
      "Jangan menunggu laporan akhir kuartal untuk menyadari margin mulai tergerus. Radar Risiko terus memantau anomali kurs, lonjakan inflasi produsen, dan beban utang, lalu merangkumnya dalam Risk Register prioritas beserta pemilik mitigasi dan nilai EBITDA yang berisiko.",
    persuasiveStoryEn:
      "Don't wait for quarter-end close to notice margin compression. Risk Radar continuously monitors FX thresholds, PPI surges, and debt costs, surfacing prioritized alerts and mitigation owners.",
    businessValueId: "Mengubah pemantauan risiko yang reaktif menjadi sistem peringatan dini terukur bagi Treasury & Risk Manager.",
    businessValueEn: "Transforms reactive risk reviews into quantifiable early-warning workflows for Treasury & Risk teams.",
    inputsFrom: ["macro_hub", "scenario_impact_hub"],
    outputsTo: ["ai_research_hub", "governance_hub"],
    accentHex: "#F6465D",
    subModules: [
      {
        id: "risk_radar",
        labelId: "Peringatan Dini & Risk Register",
        labelEn: "Alerts & Risk Register",
        taglineId: "Kelola status peringatan aktif, matriks probabilitas-dampak, serta rencana mitigasi perusahaan.",
        taglineEn: "Acknowledge active alerts, inspect likelihood-impact matrices, and track mitigation plans.",
      },
    ],
  },
  {
    id: "ai_research_hub",
    stageNumber: 6,
    groupId: "ANALITIK, PROYEKSI & KEPUTUSAN",
    groupEn: "ANALYTICS, FORECAST & DECISIONS",
    titleId: "Riset AI & Narasi Eksekutif",
    titleEn: "AI Research & Narratives",
    shortDescId: "Orkestrasi Multi-Agent AI, manajemen proyek riset & hipotesis, serta narasi eksekutif 5-level.",
    shortDescEn: "Multi-Agent AI orchestration, research project workspace, and 5-level executive narrative generator.",
    persuasiveStoryId:
      "Ubah tumpukan grafik menjadi memo direksi yang meyakinkan. Kami menggabungkan ruang kerja Multi-Agent AI, pengelolaan hipotesis riset makro, dan generator Narasi 5-Level agar Anda mendapatkan rekomendasi berbasis bukti data—tetap berada di bawah kendali gerbang persetujuan manusia (*Human Approval Gate*).",
    persuasiveStoryEn:
      "Turn dense charts into persuasive boardroom memos. Combining Multi-Agent AI orchestration, structured research hypotheses, and 5-level executive narratives—all guarded by an explicit Human Approval Gate.",
    businessValueId: "Menggabungkan 3 ruang riset & narasi terpisah sehingga riset ekonom, narasi manajerial, dan AI berjalan selaras.",
    businessValueEn: "Consolidates 3 overlapping research & narrative spaces into one evidence-backed executive workflow.",
    inputsFrom: ["analytics_hub", "scenario_impact_hub", "risk_radar"],
    outputsTo: ["governance_hub"],
    requiredPermission: "run_ai_agent",
    accentHex: "#2DBDB6",
    mergedCountNoteId: "Menggabungkan 3 menu sebelumnya: AI Research Workspace + Research Workspace + Narrative Intelligence",
    mergedCountNoteEn: "Consolidated 3 legacy views: AI Research Workspace + Research Workspace + Narrative Intelligence",
    subModules: [
      {
        id: "ai_workspace",
        labelId: "Multi-Agent AI Analyst",
        labelEn: "Multi-Agent AI Analyst",
        taglineId: "Ajukan pertanyaan strategis makro-finansial dan terima laporan terstruktur lengkap dengan jejak bukti DB.",
        taglineEn: "Ask macro-financial questions and receive structured multi-agent briefs with database provenance.",
      },
      {
        id: "p4_research_workspace",
        labelId: "Proyek & Hipotesis Riset",
        labelEn: "Research Projects & Notes",
        taglineId: "Simpan proyek riset, dokumentasikan hipotesis ekonomi, catatan analisis, dan bukti terverifikasi.",
        taglineEn: "Organize macro research projects, document hypotheses, notes, and curated evidence.",
        mergedLegacyNames: ["Research Workspace (P4.09)"],
      },
      {
        id: "p4_narrative",
        labelId: "Narasi Eksekutif 5-Level",
        labelEn: "5-Level Narrative Engine",
        taglineId: "Susun narasi otomatis dari level sinyal data hingga implikasi keputusan manajemen.",
        taglineEn: "Generate structured narratives spanning data signals, causality, and boardroom implications.",
        mergedLegacyNames: ["Narrative Intelligence (P4)"],
      },
    ],
  },
  {
    id: "governance_hub",
    stageNumber: 6,
    groupId: "LAPORAN, KEAMANAN & SISTEM",
    groupEn: "REPORTS, SECURITY & SYSTEM",
    titleId: "Laporan, Pengaturan & Admin",
    titleEn: "Reports, Settings & Admin",
    shortDescId: "11 template ekspor PDF/XLSX/CSV, pengaturan PIN login, RBAC 12-role, audit trail & diagnostik sistem.",
    shortDescEn: "11 PDF/XLSX/CSV report templates, PIN login security, 12-role RBAC, audit trail & system diagnostics.",
    persuasiveStoryId:
      "Muara dari seluruh proses analisis dan kendali keamanan aplikasi Anda. Cetak paket laporan direksi dalam PDF/Excel/CSV hanya dengan sekali klik, atur keamanan PIN login dan kunci otomatis, kelola hak akses 12 peran RBAC, serta pantau kesehatan arsitektur sistem dari satu pusat kendali yang rapi.",
    persuasiveStoryEn:
      "The final executive delivery & governance control center. Export boardroom PDF/XLSX/CSV reports in one click, configure application login PIN & auto-lock, manage 12-role RBAC & audit trails, and inspect system diagnostics.",
    businessValueId: "Menyatukan Pelaporan, Pengaturan PIN, Administrasi RBAC, dan Development Center tanpa menumpuk menu sidebar.",
    businessValueEn: "Unifies Reporting, PIN Security Settings, RBAC Administration, and System Diagnostics in one clean hub.",
    inputsFrom: ["executive_overview", "forecasting_hub", "scenario_impact_hub", "risk_radar", "ai_research_hub"],
    outputsTo: [],
    accentHex: "#3B82F6",
    mergedCountNoteId: "Menggabungkan 4 menu sebelumnya: Reports & Publications + Pengaturan Aplikasi + Administration + Development Center",
    mergedCountNoteEn: "Consolidated 4 legacy views: Reports & Publications + App Settings + Administration + Development Center",
    subModules: [
      {
        id: "reports",
        labelId: "Laporan & Ekspor (PDF/XLSX/CSV)",
        labelEn: "Reports & Exports",
        taglineId: "11 template laporan makro & finansial institusional lengkap dengan arsip database.",
        taglineEn: "11 institutional macro & financial templates with PDF, XLSX, and CSV exports.",
      },
      {
        id: "settings",
        labelId: "Keamanan PIN & Preferensi",
        labelEn: "PIN Security & Preferences",
        taglineId: "Aktifkan/ubah PIN login, atur kunci otomatis, bahasa, mata uang, dan kerapatan tampilan.",
        taglineEn: "Enable/change login PIN, set auto-lock timeout, display language, currency, and UI density.",
      },
      {
        id: "administration",
        labelId: "RBAC, Sinkronisasi & Audit Trail",
        labelEn: "RBAC, Sync & Audit Trail",
        taglineId: "Kelola 12-role akses pengguna, sinkronisasi lokal IndexedDB, dan rekam jejak audit sistem.",
        taglineEn: "Manage 12-role permissions, local IndexedDB synchronization, and full system audit logs.",
      },
      {
        id: "development_center",
        labelId: "Diagnostik & Registry Sistem",
        labelEn: "System Diagnostics",
        taglineId: "Audit kesehatan modul, verifikasi database/API, dan pemantauan kesiapan arsitektur.",
        taglineEn: "Inspect module health registry, database/API verification, and architecture diagnostics.",
      },
    ],
  },
];

export const CONSOLIDATION_LEDGER: ConsolidationRecord[] = [
  {
    unifiedHubId: "data_hub",
    unifiedHubNameId: "Pusat Data & Sumber",
    unifiedHubNameEn: "Data & Sources Hub",
    legacyModules: ["Economic Data Center", "Data Sources"],
    reasonId: "Keduanya membuka komponen yang sama (DataCenterView). Digabung menjadi satu pintu data + konektor API agar pencarian & sinkronisasi lebih cepat.",
    reasonEn: "Both opened the same DataCenterView. Unified into one gateway for exploration, ingestion, and official API sync.",
  },
  {
    unifiedHubId: "macro_hub",
    unifiedHubNameId: "Intelijen Sektor Makro",
    unifiedHubNameEn: "Macro Sector Intelligence",
    legacyModules: [
      "Inflation & Purchasing Power",
      "Interest Rate Intelligence",
      "FX Intelligence",
      "Commodity & Energy",
      "GDP & Growth",
      "Labor Intelligence",
      "Industry Intelligence",
      "Industry Research (Duplikat P4)",
      "Global Economic Intelligence",
      "Country Comparison (Duplikat P4)",
    ],
    reasonId: "10 menu terpisah—termasuk duplikasi Industry vs Industry Research serta Global Macro vs Country Comparison—disatukan ke dalam 1 ruang kerja sektoral bertab rapi.",
    reasonEn: "10 scattered items—including overlapping Industry/Industry Research and Global/Country Comparison—merged into one tabbed sector workspace.",
  },
  {
    unifiedHubId: "analytics_hub",
    unifiedHubNameId: "Lab Analitik & Ekonometrika",
    unifiedHubNameEn: "Analytics & Econometrics Lab",
    legacyModules: [
      "Analytics Overview",
      "Indicator Calculation",
      "Correlation Analysis",
      "Statistical Analysis",
      "Economic Cycle",
      "Regime Detection",
      "Event Study",
      "Custom Indicator Builder",
    ],
    reasonId: "Kedelapan menu sebelumnya sama-sama mengarah ke EconomicAnalyticsView. Kini menjadi satu laboratorium bertab terurut dari rumus dasar hingga indikator kustom.",
    reasonEn: "All 8 items rendered EconomicAnalyticsView. Now organized as one progressive quantitative lab with single-row tabs.",
  },
  {
    unifiedHubId: "forecasting_hub",
    unifiedHubNameId: "Forecasting & Model",
    unifiedHubNameEn: "Forecasting & Models",
    legacyModules: ["Forecasting & Nowcasting", "Model Governance"],
    reasonId: "Keduanya memakai ForecastingView. Disatukan agar setelah menjalankan proyeksi, pengguna dapat langsung memvalidasi & menyetujui modelnya.",
    reasonEn: "Both shared ForecastingView. Merged so users run forecasts and review/approve model lifecycles in one continuous workflow.",
  },
  {
    unifiedHubId: "scenario_impact_hub",
    unifiedHubNameId: "Skenario & Dampak Keuangan",
    unifiedHubNameEn: "Scenarios & Financial Impact",
    legacyModules: [
      "Scenario & Stress Testing",
      "Financial Impact Engine",
      "Financial Transmission (Duplikat P4)",
    ],
    reasonId: "Tiga modul transmisi & simulasi makro-ke-keuangan digabung agar alur dari guncangan makro ke P&L dan Cash Flow tidak terputus.",
    reasonEn: "Three overlapping stress testing and P&L transmission views combined into one cohesive simulation workbench.",
  },
  {
    unifiedHubId: "ai_research_hub",
    unifiedHubNameId: "Riset AI & Narasi Eksekutif",
    unifiedHubNameEn: "AI Research & Narratives",
    legacyModules: [
      "AI Research Workspace",
      "Research Workspace (Duplikat P4)",
      "Narrative Intelligence",
    ],
    reasonId: "Dua ruang kerja riset yang tumpang tindih dan generator narasi disatukan menjadi satu studio intelijen riset & penyusunan memo eksekutif.",
    reasonEn: "Two overlapping research workspaces plus narrative generation merged into one executive intelligence studio.",
  },
  {
    unifiedHubId: "governance_hub",
    unifiedHubNameId: "Laporan, Pengaturan & Admin",
    unifiedHubNameEn: "Reports, Settings & Admin",
    legacyModules: [
      "Reports & Publications",
      "Pengaturan Aplikasi (PIN)",
      "Administration",
      "Development Center",
    ],
    reasonId: "Seluruh fungsi publikasi laporan, keamanan PIN login, kontrol RBAC, dan diagnostik sistem dipusatkan pada satu hub tata kelola.",
    reasonEn: "Consolidated report exports, PIN security settings, RBAC administration, and diagnostics under one governance hub.",
  },
];

export const LOGICAL_FLOW_STAGES: LogicalFlowStage[] = [
  {
    step: 1,
    code: "STAGE 01 · INGEST & TRUST",
    titleId: "Pengumpulan & Validasi Data Resmi",
    titleEn: "Official Data Ingestion & Quality",
    questionId: "Apakah data ekonomi yang kita pegang sudah akurat dan mutakhir?",
    questionEn: "Are our macro and financial inputs accurate and up to date?",
    explanationId:
      "Semua analisis dimulai dari fondasi data yang bersih. Aplikasi menarik rilis resmi (BI, BPS, World Bank, ECB, FRED) serta menerima unggahan CSV/XLSX internal, lalu otomatis mengecek kekosongan periode, outlier, dan histori revisi sebelum disimpan di PostgreSQL lokal maupun cloud.",
    explanationEn:
      "Every decision starts with clean data. The app ingests official feeds (BI, BPS, World Bank, ECB, FRED) plus internal CSV/XLSX uploads, automatically validating missing periods, outliers, and revision history.",
    hubIds: ["data_hub"],
    accentHex: "#0ECB81",
    outputsId: ["27+ seri makro terverifikasi", "Skor kualitas data & jejak revisi", "Master mata uang & satuan"],
    outputsEn: ["27+ verified macro series", "Quality scores & revision trail", "Currency & unit master data"],
  },
  {
    step: 2,
    code: "STAGE 02 · OBSERVE & CONTEXTUALIZE",
    titleId: "Pemantauan Eksekutif & Radar 8 Sektor",
    titleEn: "Executive Telemetry & 8-Sector Radar",
    questionId: "Apa yang sedang terjadi di ekonomi Indonesia, industri, dan global hari ini?",
    questionEn: "What is happening across Indonesia, our industry, and global markets today?",
    explanationId:
      "Data mentah diterjemahkan menjadi sinyal visual yang langsung terbaca: inflasi inti vs pangan, pergerakan BI Rate, volatilitas USD/IDR, harga energi/komoditas, daya beli tenaga kerja, hingga perbandingan negara ASEAN & global—disandingkan langsung dengan baseline keuangan perusahaan.",
    explanationEn:
      "Raw series are transformed into immediately readable telemetry: core vs food inflation, BI Rate spreads, FX volatility, commodities, labor, and global benchmarks aligned against company financials.",
    hubIds: ["executive_overview", "macro_hub"],
    accentHex: "#FCD535",
    outputsId: ["Kokpit KPI & sparkline live", "Kalkulator inflasi/hedging internal", "Benchmark industri & negara"],
    outputsEn: ["Live KPI & sparkline cockpit", "Internal inflation/hedge calculators", "Industry & country benchmarks"],
  },
  {
    step: 3,
    code: "STAGE 03 · DIAGNOSE & MODEL",
    titleId: "Analisis Kuantitatif, Ekonometrika & Proyeksi",
    titleEn: "Quantitative Analysis, Econometrics & Forecasting",
    questionId: "Mengapa tren ini terjadi dan ke mana arahnya 6–12 bulan ke depan?",
    questionEn: "Why is this trend happening and where is it headed over the next 6–12 months?",
    explanationId:
      "Di sinilah mesin statistik bekerja: mengukur korelasi lead-lag, menjalankan regresi multivariat, mendeteksi pergeseran rezim Markov dan siklus ekonomi, lalu memproyeksikan jalur masa depan lewat 7 keluarga model (ARIMA, VAR, GARCH, State-Space, ML Ridge, Ensemble) dengan uji akurasi walk-forward.",
    explanationEn:
      "Statistical and econometric engines uncover lead-lag causality, detect Markov regimes and business cycles, and forecast 6–12 months ahead via 7 model families validated with zero-leakage walk-forward backtests.",
    hubIds: ["analytics_hub", "forecasting_hub"],
    accentHex: "#2DBDB6",
    outputsId: ["Korelasi & regresi terukur", "Deteksi rezim & event study", "Proyeksi P10/P50/P90 tervalidasi"],
    outputsEn: ["Measured correlations & regressions", "Regime & event study diagnostics", "Validated P10/P50/P90 forecasts"],
  },
  {
    step: 4,
    code: "STAGE 04 · TRANSLATE TO FINANCE",
    titleId: "Simulasi Skenario & Transmisi ke Laporan Keuangan",
    titleEn: "Stress Testing & Macro-to-Finance Transmission",
    questionId: "Seberapa besar dampak gejolak makro terhadap Laba, EBITDA, dan Arus Kas kita?",
    questionEn: "How much will macro shocks impact Revenue, EBITDA, and Cash Flow?",
    explanationId:
      "Angka makro diubah menjadi Rupiah nyata di laporan P&L dan Cash Flow perusahaan Anda melalui 1.000 simulasi Monte Carlo dan Reverse Stress Test. Seluruh simulasi terisolasi secara ketat di layer khusus sehingga tidak pernah mengubah data General Ledger aktual.",
    explanationEn:
      "Macro movements translate into exact Rupiah impact on P&L and Cash Flow through 1,000 Monte Carlo trials and Reverse Stress breakevens—strictly isolated from actual General Ledger records.",
    hubIds: ["scenario_impact_hub"],
    accentHex: "#FCD535",
    outputsId: ["Atribusi dampak ke P&L (0,00 diff)", "Distribusi risiko Monte Carlo", "Titik impas krisis (Reverse Stress)"],
    outputsEn: ["0.00-diff P&L impact attribution", "Monte Carlo risk distribution", "Reverse Stress crisis thresholds"],
  },
  {
    step: 5,
    code: "STAGE 05 · GUARD & SYNTHESIZE",
    titleId: "Peringatan Risiko Dini & Sintesis AI Multi-Agent",
    titleEn: "Early Risk Warning & Multi-Agent AI Synthesis",
    questionId: "Risiko apa yang perlu segera dimitigasi dan apa rekomendasi aksi terbaik?",
    questionEn: "Which risks demand immediate mitigation and what action should leadership take?",
    explanationId:
      "Radar Risiko memberi peringatan otomatis saat indikator melewati batas aman dan mencatat EBITDA-at-Risk di Risk Register. Bersamaan dengan itu, Multi-Agent AI dan mesin Narasi 5-Level merangkai bukti data menjadi rekomendasi eksekutif yang tetap diverifikasi melalui persetujuan manusia.",
    explanationEn:
      "Risk Radar triggers early threshold alerts and tracks EBITDA-at-Risk, while Multi-Agent AI and the 5-Level Narrative Engine synthesize database evidence into human-approved executive recommendations.",
    hubIds: ["risk_radar", "ai_research_hub"],
    accentHex: "#F6465D",
    outputsId: ["Alert ambang batas real-time", "Risk Register & pemilik mitigasi", "Memo direksi & hipotesis riset"],
    outputsEn: ["Real-time threshold alerts", "Risk Register & mitigation owners", "Boardroom briefs & research notes"],
  },
  {
    step: 6,
    code: "STAGE 06 · DELIVER & PROTECT",
    titleId: "Publikasi Laporan, Tata Kelola & Keamanan PIN",
    titleEn: "Executive Reporting, Governance & PIN Security",
    questionId: "Bagaimana hasil analisis dibagikan secara aman dan terdokumentasi?",
    questionEn: "How are decisions published, audited, and securely protected?",
    explanationId:
      "Hasil akhir siap dipublikasikan lewat 11 template laporan PDF, Excel (XLSX), dan CSV, diarsipkan lengkap bersama Audit Trail dan RBAC 12-peran. Seluruh akses terminal dan database lokal dilindungi oleh PIN Login yang dapat Anda atur kapan saja di Pengaturan Aplikasi.",
    explanationEn:
      "Publish polished PDF, XLSX, and CSV briefs from 11 templates, backed by full audit trails, 12-role RBAC, and application PIN login protection configured directly inside Settings.",
    hubIds: ["governance_hub"],
    accentHex: "#3B82F6",
    outputsId: ["Ekspor PDF / XLSX / CSV", "Keamanan PIN & kunci otomatis", "Audit Trail & RBAC 12-role"],
    outputsEn: ["PDF / XLSX / CSV exports", "PIN security & auto-lock", "Audit trail & 12-role RBAC"],
  },
];

const NAV_TO_HUB_MAP: Record<NavSectionId, { hub: UnifiedHubId; subTab: NavSectionId }> = {
  executive_overview: { hub: "executive_overview", subTab: "executive_overview" },
  logical_flow: { hub: "logical_flow", subTab: "logical_flow" },

  // Data Hub
  data_hub: { hub: "data_hub", subTab: "data_center" },
  data_center: { hub: "data_hub", subTab: "data_center" },
  data_sources: { hub: "data_hub", subTab: "data_sources" },

  // Macro Sector Hub (consolidated 8 sectors + Industry Research + Country Comparison)
  macro_hub: { hub: "macro_hub", subTab: "inflation" },
  inflation: { hub: "macro_hub", subTab: "inflation" },
  interest_rates: { hub: "macro_hub", subTab: "interest_rates" },
  fx_intelligence: { hub: "macro_hub", subTab: "fx_intelligence" },
  commodities: { hub: "macro_hub", subTab: "commodities" },
  gdp_growth: { hub: "macro_hub", subTab: "gdp_growth" },
  labor: { hub: "macro_hub", subTab: "labor" },
  industry: { hub: "macro_hub", subTab: "industry" },
  p4_industry_research: { hub: "macro_hub", subTab: "p4_industry_research" },
  global_macro: { hub: "macro_hub", subTab: "global_macro" },
  p4_country_compare: { hub: "macro_hub", subTab: "p4_country_compare" },

  // Analytics & Econometrics Hub
  analytics_hub: { hub: "analytics_hub", subTab: "analytics_overview" },
  analytics_overview: { hub: "analytics_hub", subTab: "analytics_overview" },
  p4_indicator_calc: { hub: "analytics_hub", subTab: "p4_indicator_calc" },
  p4_correlation: { hub: "analytics_hub", subTab: "p4_correlation" },
  p4_statistics: { hub: "analytics_hub", subTab: "p4_statistics" },
  p4_cycle: { hub: "analytics_hub", subTab: "p4_cycle" },
  p4_regime: { hub: "analytics_hub", subTab: "p4_regime" },
  p4_event_study: { hub: "analytics_hub", subTab: "p4_event_study" },
  p4_custom_indicator: { hub: "analytics_hub", subTab: "p4_custom_indicator" },

  // Forecasting & Model Governance Hub
  forecasting_hub: { hub: "forecasting_hub", subTab: "forecasting" },
  forecasting: { hub: "forecasting_hub", subTab: "forecasting" },
  model_governance: { hub: "forecasting_hub", subTab: "model_governance" },

  // Scenario & Financial Impact Hub
  scenario_impact_hub: { hub: "scenario_impact_hub", subTab: "scenarios" },
  scenarios: { hub: "scenario_impact_hub", subTab: "scenarios" },
  financial_impact: { hub: "scenario_impact_hub", subTab: "financial_impact" },
  p4_financial_transmission: { hub: "scenario_impact_hub", subTab: "p4_financial_transmission" },

  // Risk Radar
  risk_radar: { hub: "risk_radar", subTab: "risk_radar" },

  // AI Research & Executive Narrative Hub
  ai_research_hub: { hub: "ai_research_hub", subTab: "ai_workspace" },
  ai_workspace: { hub: "ai_research_hub", subTab: "ai_workspace" },
  p4_research_workspace: { hub: "ai_research_hub", subTab: "p4_research_workspace" },
  p4_narrative: { hub: "ai_research_hub", subTab: "p4_narrative" },

  // Governance, Reports, Settings & Diagnostics Hub
  governance_hub: { hub: "governance_hub", subTab: "reports" },
  reports: { hub: "governance_hub", subTab: "reports" },
  settings: { hub: "governance_hub", subTab: "settings" },
  administration: { hub: "governance_hub", subTab: "administration" },
  development_center: { hub: "governance_hub", subTab: "development_center" },

  // Legacy Phase 5 identifiers route cleanly into Forecasting Hub
  p5_dashboard: { hub: "forecasting_hub", subTab: "forecasting" },
  p5_workspace: { hub: "forecasting_hub", subTab: "forecasting" },
  p5_model_library: { hub: "forecasting_hub", subTab: "model_governance" },
  p5_model_comparison: { hub: "forecasting_hub", subTab: "forecasting" },
  p5_arima_lab: { hub: "forecasting_hub", subTab: "forecasting" },
  p5_var_vecm_lab: { hub: "forecasting_hub", subTab: "forecasting" },
  p5_bayesian_lab: { hub: "forecasting_hub", subTab: "forecasting" },
  p5_statespace_lab: { hub: "forecasting_hub", subTab: "forecasting" },
  p5_garch_lab: { hub: "forecasting_hub", subTab: "forecasting" },
  p5_ml_lab: { hub: "forecasting_hub", subTab: "forecasting" },
  p5_dl_lab: { hub: "forecasting_hub", subTab: "forecasting" },
  p5_ensemble_center: { hub: "forecasting_hub", subTab: "forecasting" },
  p5_nowcast_center: { hub: "forecasting_hub", subTab: "forecasting" },
  p5_backtesting: { hub: "forecasting_hub", subTab: "forecasting" },
  p5_model_registry: { hub: "forecasting_hub", subTab: "model_governance" },
  p5_monitoring: { hub: "forecasting_hub", subTab: "model_governance" },
  p5_narrative_center: { hub: "ai_research_hub", subTab: "p4_narrative" },
  p5_reports: { hub: "governance_hub", subTab: "reports" },
  p5_governance: { hub: "forecasting_hub", subTab: "model_governance" },
};

export function resolveHubAndTab(nav: NavSectionId): {
  hub: UnifiedHubDescriptor;
  subTab: NavSectionId;
} {
  const mapped = NAV_TO_HUB_MAP[nav] ?? { hub: "executive_overview", subTab: "executive_overview" };
  const hub = UNIFIED_HUBS.find((h) => h.id === mapped.hub) ?? UNIFIED_HUBS[0];
  return { hub, subTab: mapped.subTab };
}

export function getHubById(id: UnifiedHubId): UnifiedHubDescriptor {
  return UNIFIED_HUBS.find((h) => h.id === id) ?? UNIFIED_HUBS[0];
}
