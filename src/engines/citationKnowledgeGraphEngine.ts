/**
 * Economic Theory Citation Knowledge Graph Engine
 * Pure TypeScript data model and graph analytics for the historical evolution
 * of economic thought from Classical (1776) to Modern DSGE & HANK (2018).
 */

export type EconomicSchoolId =
  | "classical"
  | "keynesian"
  | "growth"
  | "monetarist"
  | "rbc"
  | "new_keynesian_dsge"
  | "game_info";

export type CitationRelationType =
  | "extends"
  | "critiques"
  | "synthesizes"
  | "empirical";

export interface SchoolMeta {
  id: EconomicSchoolId;
  label: string;
  era: string;
  color: string;
  laneIndex: number; // Y-lane for chronological editorial layout
  description: string;
}

export interface CitationNode {
  id: string;
  shortLabel: string;
  titleId: string;
  titleEn: string;
  economist: string;
  year: number;
  school: EconomicSchoolId;
  jelCode: string;
  formula: string;
  landmarkWork: string;
  summaryId: string;
  searchKeyword: string; // Used to match into the 2,000-theory catalog
}

export interface CitationEdge {
  source: string;
  target: string;
  relation: CitationRelationType;
  weight: number; // 1 = notable, 2 = major, 3 = foundational
  year: number;
  note: string;
}

export interface NodeCentralityMetrics {
  id: string;
  inDegree: number;
  outDegree: number;
  crossSchoolLinks: number;
  pageRank: number; // Normalized 0 - 100
  weightedImpact: number;
}

export const ECONOMIC_SCHOOLS: SchoolMeta[] = [
  {
    id: "classical",
    label: "Klasik & Neoklasik",
    era: "1776–1890",
    color: "#59554E",
    laneIndex: 5,
    description: "Mekanisme pasar bebas, tangan tak terlihat, keunggulan komparatif, dan ekuilibrium umum.",
  },
  {
    id: "keynesian",
    label: "Keynesian & Sintesis",
    era: "1936–1962",
    color: "#E3120B",
    laneIndex: 4,
    description: "Permintaan agregat, kekakuan upah, kurva IS–LM, Phillips, dan kebijakan stabilisasi makro.",
  },
  {
    id: "growth",
    label: "Pertumbuhan Ekonomi",
    era: "1956–1992",
    color: "#0F766E",
    laneIndex: 6,
    description: "Akumulasi kapital, produktivitas faktor total (TFP), dan inovasi endogen jangka panjang.",
  },
  {
    id: "monetarist",
    label: "Monetaris & Rasional",
    era: "1956–1977",
    color: "#B45309",
    laneIndex: 3,
    description: "Peran uang, tingkat pengangguran alami, ekspektasi rasional, dan kritik terhadap model statis.",
  },
  {
    id: "rbc",
    label: "Siklus Bisnis Riil (RBC)",
    era: "1982–1988",
    color: "#7C3AED",
    laneIndex: 2,
    description: "Optimisasi mikro dinamis dengan guncangan teknologi sebagai pendorong fluktuasi bisnis.",
  },
  {
    id: "new_keynesian_dsge",
    label: "Keynesian Baru & DSGE",
    era: "1983–2018",
    color: "#006BA2",
    laneIndex: 1,
    description: "Integrasi mikropfondasi DSGE dengan kekakuan harga Calvo, aturan Taylor, friksi finansial, dan HANK.",
  },
  {
    id: "game_info",
    label: "Permainan & Informasi",
    era: "1944–1979",
    color: "#146C43",
    laneIndex: 0,
    description: "Interaksi strategis Nash, ketidakpastian utilitas, dan kegagalan pasar akibat informasi asimetris.",
  },
];

export const CITATION_RELATION_META: Record<
  CitationRelationType,
  { label: string; color: string; lineType: "solid" | "dashed" | "dotted" }
> = {
  extends: { label: "Mengembangkan", color: "#006BA2", lineType: "solid" },
  critiques: { label: "Mengkritik / Merevisi", color: "#E3120B", lineType: "dashed" },
  synthesizes: { label: "Mensintesis", color: "#7C3AED", lineType: "solid" },
  empirical: { label: "Uji Empiris / Kalibrasi", color: "#B45309", lineType: "dotted" },
};

export const CITATION_NODES: CitationNode[] = [
  // 1. Classical & Early Neoclassical
  {
    id: "smith_1776",
    shortLabel: "Smith (1776)",
    titleId: "Tangan Tak Terlihat & Pembagian Kerja",
    titleEn: "Wealth of Nations & Invisible Hand",
    economist: "Adam Smith",
    year: 1776,
    school: "classical",
    jelCode: "B12",
    formula: "Output = f(Specialization, Market_Extent)",
    landmarkWork: "An Inquiry into the Nature and Causes of the Wealth of Nations (1776)",
    summaryId: "Meletakkan dasar ilmu ekonomi modern: mekanisme harga terdesentralisasi menyelaraskan kepentingan individu menuju efisiensi pasar.",
    searchKeyword: "Adam Smith",
  },
  {
    id: "ricardo_1817",
    shortLabel: "Ricardo (1817)",
    titleId: "Keunggulan Komparatif",
    titleEn: "Theory of Comparative Advantage",
    economist: "David Ricardo",
    year: 1817,
    school: "classical",
    jelCode: "F11",
    formula: "OpportunityCost_A(X) < OpportunityCost_B(X)",
    landmarkWork: "On the Principles of Political Economy and Taxation (1817)",
    summaryId: "Membuktikan perdagangan internasional saling menguntungkan berdasarkan biaya peluang relatif, bukan keunggulan absolut semata.",
    searchKeyword: "Keunggulan Komparatif",
  },
  {
    id: "cournot_1838",
    shortLabel: "Cournot (1838)",
    titleId: "Duopoli & Kompetisi Kuantitas",
    titleEn: "Cournot Duopoly Quantity Competition",
    economist: "Antoine Augustin Cournot",
    year: 1838,
    school: "classical",
    jelCode: "L13",
    formula: "q_i* = (a − 2c_i + c_j) / 3b",
    landmarkWork: "Recherches sur les principes mathématiques de la théorie des richesses (1838)",
    summaryId: "Penggunaan kalkulus pertama dalam oligopoli dan cikal bakal konsep Ekuilibrium Nash seabad sebelum teori permainan formal.",
    searchKeyword: "Cournot",
  },
  {
    id: "walras_1874",
    shortLabel: "Walras (1874)",
    titleId: "Ekuilibrium Umum (Walrasian)",
    titleEn: "General Equilibrium Theory",
    economist: "Léon Walras",
    year: 1874,
    school: "classical",
    jelCode: "D50",
    formula: "∑ p_i · Z_i(p) = 0  (Walras' Law)",
    landmarkWork: "Éléments d'économie politique pure (1874)",
    summaryId: "Memodelkan keseimbangan simultan seluruh pasar barang dan faktor produksi melalui sistem persamaan harga relatif.",
    searchKeyword: "Walras",
  },
  {
    id: "marshall_1890",
    shortLabel: "Marshall (1890)",
    titleId: "Keseimbangan Parsial & Elastisitas",
    titleEn: "Supply, Demand & Elasticity",
    economist: "Alfred Marshall",
    year: 1890,
    school: "classical",
    jelCode: "D41",
    formula: "Q_d(P) = Q_s(P)  ;  ε = (∂Q/∂P)(P/Q)",
    landmarkWork: "Principles of Economics (1890)",
    summaryId: "Menyatukan biaya produksi klasik dan utilitas marjinal dalam kerangka kurva penawaran–permintaan serta surplus konsumen.",
    searchKeyword: "Marshall",
  },
  {
    id: "fisher_1930",
    shortLabel: "Fisher (1930)",
    titleId: "Persamaan Fisher & Pilihan Intertemporal",
    titleEn: "Fisher Interest Theory & Intertemporal Choice",
    economist: "Irving Fisher",
    year: 1930,
    school: "classical",
    jelCode: "E43",
    formula: "1 + i = (1 + r)(1 + π^e)  ;  MV = PY",
    landmarkWork: "The Theory of Interest (1930)",
    summaryId: "Menghubungkan suku bunga nominal, riil, dan ekspektasi inflasi sekaligus fondasi persamaan Euler konsumsi antar-waktu.",
    searchKeyword: "Fisher",
  },

  // 2. Game Theory & Information
  {
    id: "vnm_1944",
    shortLabel: "vNM (1944)",
    titleId: "Teori Permainan & Utilitas Ekspektasian",
    titleEn: "Theory of Games & Expected Utility",
    economist: "John von Neumann & Oskar Morgenstern",
    year: 1944,
    school: "game_info",
    jelCode: "D81",
    formula: "U(Lottery) = ∑ p_i · u(x_i)",
    landmarkWork: "Theory of Games and Economic Behavior (1944)",
    summaryId: "Meletakkan fondasi aksiomatik pengambilan keputusan dalam ketidakpastian dan interaksi strategis antar-agen ekonomi.",
    searchKeyword: "von Neumann",
  },
  {
    id: "nash_1950",
    shortLabel: "Nash (1950)",
    titleId: "Ekuilibrium Nash",
    titleEn: "Nash Equilibrium in Non-Cooperative Games",
    economist: "John F. Nash Jr.",
    year: 1950,
    school: "game_info",
    jelCode: "C72",
    formula: "u_i(s_i*, s_{-i}*) ≥ u_i(s_i, s_{-i}*) ∀i",
    landmarkWork: "Equilibrium Points in N-Person Games (PNAS, 1950)",
    summaryId: "Membuktikan keberadaan titik keseimbangan strategis pada permainan non-kooperatif menggunakan teorema titik tetap Kakutani.",
    searchKeyword: "Nash",
  },
  {
    id: "akerlof_1970",
    shortLabel: "Akerlof (1970)",
    titleId: "Asimetri Informasi (Market for Lemons)",
    titleEn: "Asymmetric Information & Adverse Selection",
    economist: "George Akerlof, Michael Spence & Joseph Stiglitz",
    year: 1970,
    school: "game_info",
    jelCode: "D82",
    formula: "P_offer = E[Quality | Price ≤ P_offer]",
    landmarkWork: "The Market for 'Lemons' (QJE, 1970)",
    summaryId: "Menunjukkan bagaimana informasi tidak simetris memicu seleksi merugikan dan kegagalan pasar kredit serta asuransi.",
    searchKeyword: "Akerlof",
  },

  // 3. Keynesian & Neoclassical Synthesis
  {
    id: "keynes_1936",
    shortLabel: "Keynes (1936)",
    titleId: "General Theory & Permintaan Agregat",
    titleEn: "Keynesian General Theory of Employment",
    economist: "John Maynard Keynes",
    year: 1936,
    school: "keynesian",
    jelCode: "E12",
    formula: "Y = C(Y) + I(r, E) + G  ;  ΔY = k · ΔG",
    landmarkWork: "The General Theory of Employment, Interest and Money (1936)",
    summaryId: "Menolak asumsi pembersihan pasar otomatis saat resesi; menegaskan pentingnya permintaan agregat dan stimulus fiskal.",
    searchKeyword: "Keynes",
  },
  {
    id: "hicks_1937",
    shortLabel: "Hicks (1937)",
    titleId: "Model IS–LM Keynesian",
    titleEn: "IS–LM Synthesis Model",
    economist: "John R. Hicks",
    year: 1937,
    school: "keynesian",
    jelCode: "E12",
    formula: "Y = C(Y−T) + I(r) + G  ;  M/P = L(r, Y)",
    landmarkWork: "Mr. Keynes and the Classics (Econometrica, 1937)",
    summaryId: "Menerjemahkan ide Keynes ke sistem persamaan simultan pasar barang (IS) dan uang (LM) yang menjadi standar kuliah makroekonomi.",
    searchKeyword: "Model IS–LM",
  },
  {
    id: "phillips_1958",
    shortLabel: "Phillips (1958)",
    titleId: "Kurva Phillips Empiris",
    titleEn: "Original Empirical Phillips Curve",
    economist: "A. W. Phillips",
    year: 1958,
    school: "keynesian",
    jelCode: "E31",
    formula: "π_w = −α(u − u*)",
    landmarkWork: "The Relation between Unemployment and the Rate of Change of Money Wage Rates (Economica, 1958)",
    summaryId: "Menemukan hubungan negatif historis antara pengangguran dan inflasi upah di Inggris selama hampir satu abad.",
    searchKeyword: "Kurva Phillips",
  },
  {
    id: "mundell_1962",
    shortLabel: "Mundell–Fleming (1962)",
    titleId: "Model Mundell–Fleming & Trilemma",
    titleEn: "Open-Economy IS–LM–BP & Impossible Trinity",
    economist: "Robert Mundell & Marcus Fleming",
    year: 1962,
    school: "keynesian",
    jelCode: "F41",
    formula: "Y = C + I(r) + G + NX(e, Y)  ;  r = r* + E[Δe]",
    landmarkWork: "Capital Mobility and Stabilization Policy (1962–1963)",
    summaryId: "Memperluas IS–LM ke perekonomian terbuka dengan arus modal internasional serta merumuskan Trilemma Moneter.",
    searchKeyword: "Mundell–Fleming",
  },

  // 4. Growth Economics
  {
    id: "solow_1956",
    shortLabel: "Solow–Swan (1956)",
    titleId: "Model Pertumbuhan Neoklasik Solow",
    titleEn: "Solow–Swan Growth Model",
    economist: "Robert Solow & Trevor Swan",
    year: 1956,
    school: "growth",
    jelCode: "O41",
    formula: "Δk = s·f(k) − (n + δ + g)·k",
    landmarkWork: "A Contribution to the Theory of Economic Growth (QJE, 1956)",
    summaryId: "Membuktikan pertumbuhan jangka panjang per kapita ditopang oleh kemajuan teknologi eksogen (residu Solow / TFP).",
    searchKeyword: "Solow",
  },
  {
    id: "romer_1990",
    shortLabel: "Romer (1990)",
    titleId: "Pertumbuhan Endogen & Ide Non-Rival",
    titleEn: "Endogenous Technological Change",
    economist: "Paul M. Romer",
    year: 1990,
    school: "growth",
    jelCode: "O30",
    formula: "ΔA = δ · H_A · A",
    landmarkWork: "Endogenous Technological Change (JPE, 1990)",
    summaryId: "Menginternalisasi inovasi teknologi melalui R&D berinsentif monopoli paten sebagai mesin pertumbuhan tanpa batas.",
    searchKeyword: "Romer",
  },

  // 5. Monetarist & Rational Expectations Counter-Revolution
  {
    id: "friedman_1968",
    shortLabel: "Friedman (1968)",
    titleId: "Monetarisme & Tingkat Alami (NAIRU)",
    titleEn: "Role of Monetary Policy & Natural Rate",
    economist: "Milton Friedman",
    year: 1968,
    school: "monetarist",
    jelCode: "E51",
    formula: "π_t = π_t^e − β(u_t − u_n)",
    landmarkWork: "The Role of Monetary Policy (AER, 1968)",
    summaryId: "Menegaskan inflasi adalah fenomena moneter dan trade-off Phillips menghilang dalam jangka panjang saat ekspektasi menyesuaikan.",
    searchKeyword: "Friedman",
  },
  {
    id: "phelps_1967",
    shortLabel: "Phelps (1967)",
    titleId: "Kurva Phillips Diperluas Ekspektasi",
    titleEn: "Expectations-Augmented Phillips Curve",
    economist: "Edmund S. Phelps",
    year: 1967,
    school: "monetarist",
    jelCode: "E31",
    formula: "π_t = E_{t−1}[π_t] − β(u_t − u*)",
    landmarkWork: "Phillips Curves, Expectations of Inflation and Optimal Unemployment (Economica, 1967)",
    summaryId: "Merumuskan mikrofondasi pasar tenaga kerja dan ekspektasi adaptif yang memprediksi fenomena stagflasi tahun 1970-an.",
    searchKeyword: "Phillips",
  },
  {
    id: "lucas_1976",
    shortLabel: "Lucas (1976)",
    titleId: "Kritik Lucas & Ekspektasi Rasional",
    titleEn: "Lucas Critique & Rational Expectations",
    economist: "Robert E. Lucas Jr.",
    year: 1976,
    school: "monetarist",
    jelCode: "E13",
    formula: "E_t[x_{t+1}] = E[x_{t+1} | Ω_t]",
    landmarkWork: "Econometric Policy Evaluation: A Critique (1976)",
    summaryId: "Menunjukkan parameter makro tereduksi ikut berubah bila rezim kebijakan berubah, sehingga model wajib memiliki mikrofondasi struktural.",
    searchKeyword: "Lucas",
  },
  {
    id: "kp_1977",
    shortLabel: "Kydland–Prescott (1977)",
    titleId: "Inkonsistensi Waktu & Kredibilitas",
    titleEn: "Rules Rather Than Discretion",
    economist: "Finn Kydland & Edward Prescott",
    year: 1977,
    school: "monetarist",
    jelCode: "E61",
    formula: "Loss(Rules) < Loss(Discretion) under RE",
    landmarkWork: "Rules Rather Than Discretion: The Inconsistency of Optimal Plans (JPE, 1977)",
    summaryId: "Membuktikan kebijakan diskresi memicu bias inflasi karena kurangnya komitmen kredibel dari otoritas moneter.",
    searchKeyword: "Kydland",
  },

  // 6. Real Business Cycle (RBC)
  {
    id: "rbc_1982",
    shortLabel: "RBC (1982)",
    titleId: "Model Siklus Bisnis Riil (RBC)",
    titleEn: "Real Business Cycle Theory",
    economist: "Finn Kydland & Edward Prescott",
    year: 1982,
    school: "rbc",
    jelCode: "E32",
    formula: "max E_0 ∑ β^t U(c_t, 1−n_t)  ;  ln A_t = ρ ln A_{t−1} + ε_t",
    landmarkWork: "Time to Build and Aggregate Fluctuations (Econometrica, 1982)",
    summaryId: "Pelopor metodologi DSGE: memodelkan fluktuasi siklus bisnis sebagai respons optimal agen terhadap guncangan produktivitas (TFP).",
    searchKeyword: "Real Business Cycle",
  },

  // 7. New Keynesian & Modern DSGE
  {
    id: "calvo_1983",
    shortLabel: "Calvo (1983)",
    titleId: "Penetapan Harga Bertahap Calvo",
    titleEn: "Calvo Staggered Price Rigidity",
    economist: "Guillermo A. Calvo",
    year: 1983,
    school: "new_keynesian_dsge",
    jelCode: "E31",
    formula: "π_t = β E_t[π_{t+1}] + κ y_t  (κ = (1−θ)(1−βθ)/θ)",
    landmarkWork: "Staggered Prices in a Utility-Maximizing Framework (JME, 1983)",
    summaryId: "Memasukkan kekakuan harga probabilistik ke dalam optimisasi dinamis sehingga melahirkan Kurva Phillips Keynesian Baru (NKPC).",
    searchKeyword: "Calvo",
  },
  {
    id: "mankiw_1985",
    shortLabel: "Mankiw (1985)",
    titleId: "Biaya Menu & Kekakuan Nominal",
    titleEn: "Menu Costs & Small Nominal Rigidities",
    economist: "N. Gregory Mankiw",
    year: 1985,
    school: "new_keynesian_dsge",
    jelCode: "E31",
    formula: "MenuCost < ΔWelfare_Social",
    landmarkWork: "Small Menu Costs and Large Business Cycles (QJE, 1985)",
    summaryId: "Membuktikan biaya penyesuaian harga yang sangat kecil bagi perusahaan dapat menciptakan eksternalitas fluktuasi agregat besar.",
    searchKeyword: "Biaya Menu",
  },
  {
    id: "taylor_1993",
    shortLabel: "Taylor (1993)",
    titleId: "Aturan Kebijakan Moneter Taylor",
    titleEn: "Taylor Monetary Policy Rule",
    economist: "John B. Taylor",
    year: 1993,
    school: "new_keynesian_dsge",
    jelCode: "E52",
    formula: "i_t = r* + π_t + φ_π(π_t − π*) + φ_y(y_t − y*)",
    landmarkWork: "Discretion versus Policy Rules in Practice (1993)",
    summaryId: "Formula praktis suku bunga bank sentral yang merespons inflasi dan output gap serta menjaga Prinsip Taylor (φ_π > 1).",
    searchKeyword: "Taylor Rule",
  },
  {
    id: "bgg_1999",
    shortLabel: "BGG (1999)",
    titleId: "Akselerator Keuangan (Financial Accelerator)",
    titleEn: "Bernanke–Gertler–Gilchrist Financial Accelerator",
    economist: "Ben Bernanke, Mark Gertler & Simon Gilchrist",
    year: 1999,
    school: "new_keynesian_dsge",
    jelCode: "E44",
    formula: "E[R_k] − R_f = s(NetWorth / Assets)",
    landmarkWork: "The Financial Accelerator in a Quantitative Business Cycle Framework (1999)",
    summaryId: "Memasukkan friksi pasar kredit dan premi pembiayaan eksternal ke dalam model makro dinamis DSGE.",
    searchKeyword: "Akselerator Keuangan",
  },
  {
    id: "cgw_1999",
    shortLabel: "NK DSGE (1999)",
    titleId: "Model 3-Persamaan NK DSGE",
    titleEn: "New Keynesian 3-Equation DSGE (IS–NKPC–TR)",
    economist: "Richard Clarida, Jordi Galí & Michael Woodford",
    year: 1999,
    school: "new_keynesian_dsge",
    jelCode: "E52",
    formula: "IS: x_t = E[x_{t+1}]−σ⁻¹(i_t−E[π_{t+1}]) | NKPC: π_t = βE[π_{t+1}]+κx_t",
    landmarkWork: "The Science of Monetary Policy (JEL, 1999)",
    summaryId: "Sintesis Neoklasik Baru: menyatukan mikrofondasi RBC, kekakuan harga Calvo, dan aturan suku bunga Taylor.",
    searchKeyword: "New Keynesian",
  },
  {
    id: "sw_2007",
    shortLabel: "Smets–Wouters (2007)",
    titleId: "DSGE Bayesian Skala Penuh",
    titleEn: "Estimated Bayesian DSGE Model",
    economist: "Frank Smets & Rafael Wouters",
    year: 2007,
    school: "new_keynesian_dsge",
    jelCode: "E37",
    formula: "p(θ | Y^T) ∝ L(Y^T | θ) · p(θ)",
    landmarkWork: "Shocks and Frictions in US Business Cycles (AER, 2007)",
    summaryId: "Estimasi Bayesian model DSGE berfriksi jamak yang diadopsi secara luas oleh bank sentral global untuk proyeksi kebijakan.",
    searchKeyword: "Bayesian",
  },
  {
    id: "hank_2018",
    shortLabel: "HANK (2018)",
    titleId: "Heterogeneous-Agent New Keynesian (HANK)",
    titleEn: "HANK Monetary Policy & Inequality",
    economist: "Greg Kaplan, Benjamin Moll & Gianluca Violante",
    year: 2018,
    school: "new_keynesian_dsge",
    jelCode: "E52",
    formula: "Distribution(a_i, z_i) → MPC_i · Transmission(i_t, Fiscal)",
    landmarkWork: "Monetary Policy According to HANK (AER, 2018)",
    summaryId: "Mengganti agen tunggal DSGE dengan distribusi rumah tangga heterogen dan keterbatasan likuiditas, menyoroti kanal distribusi dan fiskal.",
    searchKeyword: "Keynesian",
  },
];

export const CITATION_EDGES: CitationEdge[] = [
  // Classical internal foundations
  { source: "smith_1776", target: "ricardo_1817", relation: "extends", weight: 3, year: 1817, note: "Memformalkan prinsip spesialisasi Smith menjadi teori nilai kerja & keunggulan komparatif." },
  { source: "smith_1776", target: "walras_1874", relation: "extends", weight: 3, year: 1874, note: "Mematematisasi konsep 'Tangan Tak Terlihat' ke dalam sistem ekuilibrium umum simultan." },
  { source: "smith_1776", target: "marshall_1890", relation: "extends", weight: 2, year: 1890, note: "Menghubungkan pasar bebas Smith dengan elastisitas harga dan surplus ekonomi." },
  { source: "ricardo_1817", target: "marshall_1890", relation: "synthesizes", weight: 2, year: 1890, note: "Menggabungkan sisi biaya produksi klasik dengan utilitas marjinal sisi permintaan." },
  { source: "cournot_1838", target: "marshall_1890", relation: "extends", weight: 1, year: 1890, note: "Memperkenalkan alat kalkulus kurva permintaan dan pendapatan marjinal." },
  { source: "walras_1874", target: "fisher_1930", relation: "extends", weight: 2, year: 1930, note: "Memperluas ekuilibrium statis ke alokasi konsumsi dan suku bunga antar-waktu." },
  { source: "walras_1874", target: "solow_1956", relation: "extends", weight: 2, year: 1956, note: "Menggunakan kerangka pasar bersih (market clearing) untuk pertumbuhan makro jangka panjang." },

  // Game Theory branch
  { source: "cournot_1838", target: "nash_1950", relation: "extends", weight: 3, year: 1950, note: "Ekuilibrium Nash menggeneralisasi ide kestabilan reaksi terbaik dari duopoli Cournot." },
  { source: "vnm_1944", target: "nash_1950", relation: "extends", weight: 3, year: 1950, note: "Memperluas analisis permainan zero-sum dua pemain ke permainan non-kooperatif N-pemain." },
  { source: "vnm_1944", target: "akerlof_1970", relation: "extends", weight: 2, year: 1970, note: "Menerapkan utilitas ekspektasian pada kondisi ketidakpastian kualitas produk." },
  { source: "nash_1950", target: "akerlof_1970", relation: "extends", weight: 2, year: 1970, note: "Menjelaskan kegagalan pasar akibat keseimbangan strategi di bawah informasi asimetris." },
  { source: "nash_1950", target: "kp_1977", relation: "extends", weight: 2, year: 1977, note: "Membingkai interaksi bank sentral dan publik sebagai permainan strategis dinamis." },
  { source: "akerlof_1970", target: "bgg_1999", relation: "extends", weight: 3, year: 1999, note: "Asimetri informasi kredit menjadi fondasi premi pembiayaan eksternal di akselerator keuangan." },

  // Keynesian revolution
  { source: "marshall_1890", target: "keynes_1936", relation: "critiques", weight: 3, year: 1936, note: "Mengkritik asumsi pasar tenaga kerja klasik yang selalu bersih otomatis saat resesi." },
  { source: "fisher_1930", target: "keynes_1936", relation: "critiques", weight: 2, year: 1936, note: "Menentang dikotomi klasik dan memperkenalkan motif spekulasi likuiditas uang." },
  { source: "keynes_1936", target: "hicks_1937", relation: "extends", weight: 3, year: 1937, note: "Merangkum General Theory ke dalam diagram keseimbangan simultan IS–LM." },
  { source: "walras_1874", target: "hicks_1937", relation: "synthesizes", weight: 2, year: 1937, note: "Menyintesis metode ekuilibrium umum Walrasian dengan pemikiran permintaan agregat Keynes." },
  { source: "hicks_1937", target: "mundell_1962", relation: "extends", weight: 3, year: 1962, note: "Menambahkan keseimbangan neraca pembayaran (BP) dan nilai tukar ke dalam kerangka IS–LM." },
  { source: "keynes_1936", target: "phillips_1958", relation: "empirical", weight: 2, year: 1958, note: "Memberikan dukungan empiris adanya hubungan terbalik pengangguran dan tekanan upah." },
  { source: "hicks_1937", target: "solow_1956", relation: "synthesizes", weight: 1, year: 1956, note: "Melengkapi sisi permintaan jangka pendek dengan sisi penawaran jangka panjang." },

  // Growth branch
  { source: "ricardo_1817", target: "solow_1956", relation: "extends", weight: 1, year: 1956, note: "Mengadaptasi konsep hasil marjinal yang menurun ke fungsi produksi agregat." },
  { source: "solow_1956", target: "romer_1990", relation: "critiques", weight: 3, year: 1990, note: "Mengkritik teknologi eksogen residu Solow dengan memodelkan R&D sebagai keputusan ekonomi." },
  { source: "solow_1956", target: "rbc_1982", relation: "extends", weight: 3, year: 1982, note: "Memasukkan guncangan produktivitas stokastik (TFP) ke kerangka pertumbuhan neoklasik." },

  // Monetarist & Rational Expectations Counter-Revolution
  { source: "phillips_1958", target: "phelps_1967", relation: "critiques", weight: 3, year: 1967, note: "Menunjukkan kurva Phillips tidak stabil bila ekspektasi inflasi pekerja ikut berubah." },
  { source: "fisher_1930", target: "friedman_1968", relation: "extends", weight: 2, year: 1968, note: "Menghidupkan kembali persamaan kuantitas uang MV=PY dalam monetarisme modern." },
  { source: "keynes_1936", target: "friedman_1968", relation: "critiques", weight: 3, year: 1968, note: "Menolak efektivitas permanen stimulus fiskal/moneter untuk menekan pengangguran di bawah tingkat alami." },
  { source: "phillips_1958", target: "friedman_1968", relation: "critiques", weight: 3, year: 1968, note: "Memperkenalkan tingkat pengangguran alami (NAIRU) dan kurva Phillips jangka panjang vertikal." },
  { source: "phelps_1967", target: "lucas_1976", relation: "extends", weight: 2, year: 1976, note: "Mengganti ekspektasi adaptif dengan ekspektasi rasional yang melihat ke depan." },
  { source: "friedman_1968", target: "lucas_1976", relation: "extends", weight: 3, year: 1976, note: "Memperketat kritik terhadap eksploitasi kurva Phillips menjadi Kritik Lucas ekonometrika." },
  { source: "hicks_1937", target: "lucas_1976", relation: "critiques", weight: 3, year: 1976, note: "Menilai model IS–LM makro tereduksi tidak invarian terhadap perubahan rezim kebijakan." },
  { source: "lucas_1976", target: "kp_1977", relation: "extends", weight: 3, year: 1977, note: "Mengaplikasikan ekspektasi rasional untuk menunjukkan jebakan inkonsistensi waktu kebijakan." },

  // RBC
  { source: "lucas_1976", target: "rbc_1982", relation: "extends", weight: 3, year: 1982, note: "Membangun model siklus bisnis bermikrofondasi yang kebal terhadap Kritik Lucas." },
  { source: "fisher_1930", target: "rbc_1982", relation: "extends", weight: 2, year: 1982, note: "Menerapkan substitusi konsumsi dan jam kerja antar-waktu melalui persamaan Euler." },
  { source: "walras_1874", target: "rbc_1982", relation: "extends", weight: 2, year: 1982, note: "Mengasumsikan ekuilibrium kompetitif dinamis stokastik yang selalu bersih." },

  // New Keynesian & Modern DSGE Synthesis
  { source: "keynes_1936", target: "calvo_1983", relation: "synthesizes", weight: 2, year: 1983, note: "Memberikan mikrofondasi dinamis pada gagasan kekakuan harga Keynesian." },
  { source: "lucas_1976", target: "calvo_1983", relation: "synthesizes", weight: 2, year: 1983, note: "Menetapkan harga optimal ke depan menggunakan ekspektasi rasional." },
  { source: "keynes_1936", target: "mankiw_1985", relation: "extends", weight: 2, year: 1985, note: "Menjelaskan asal mikro mengapa harga nominal tidak langsung menyesuaikan saat permintaan turun." },
  { source: "kp_1977", target: "taylor_1993", relation: "extends", weight: 3, year: 1993, note: "Menerjemahkan argumen aturan kebijakan kredibel menjadi formula suku bunga operasional." },
  { source: "friedman_1968", target: "taylor_1993", relation: "empirical", weight: 2, year: 1993, note: "Menjaga jangkar inflasi nominal melalui respons suku bunga agresif terhadap deviasi inflasi." },
  { source: "rbc_1982", target: "cgw_1999", relation: "synthesizes", weight: 3, year: 1999, note: "Mengadopsi struktur optimisasi dinamis stokastik RBC sebagai tulang punggung DSGE." },
  { source: "calvo_1983", target: "cgw_1999", relation: "synthesizes", weight: 3, year: 1999, note: "Mengintegrasikan Kurva Phillips Keynesian Baru (NKPC) ke dalam sistem 3-persamaan." },
  { source: "mankiw_1985", target: "cgw_1999", relation: "synthesizes", weight: 2, year: 1999, note: "Menopang relevansi kebijakan moneter jangka pendek akibat friksi nominal." },
  { source: "taylor_1993", target: "cgw_1999", relation: "synthesizes", weight: 3, year: 1999, note: "Menjadikan aturan suku bunga Taylor sebagai persamaan ketiga penutup model DSGE." },
  { source: "cgw_1999", target: "bgg_1999", relation: "extends", weight: 2, year: 1999, note: "Memperluas NK DSGE dengan neraca perbankan dan guncangan krisis kredit." },
  { source: "cgw_1999", target: "sw_2007", relation: "empirical", weight: 3, year: 2007, note: "Mengestimasi secara Bayesian seluruh parameter struktural DSGE dengan data AS aktual." },
  { source: "bgg_1999", target: "sw_2007", relation: "empirical", weight: 2, year: 2007, note: "Menjadi acuan friksi investasi & keuangan dalam model bank sentral pascakrisis 2008." },
  { source: "cgw_1999", target: "hank_2018", relation: "critiques", weight: 3, year: 2018, note: "Mengkritik asumsi agen tunggal (representative agent) dan memperkenalkan heterogenitas MPC." },
  { source: "akerlof_1970", target: "hank_2018", relation: "extends", weight: 1, year: 2018, note: "Friksi likuiditas rumah tangga menyebabkan kegagalan pasar asuransi pendapatan idyosinkratik." },
  { source: "sw_2007", target: "hank_2018", relation: "extends", weight: 2, year: 2018, note: "Membangun generasi baru model kebijakan moneter–fiskal berbasis distribusi kekayaan." },
];

/** Iterative PageRank + degree & cross-school bridge metrics */
export function computeGraphMetrics(
  nodes: CitationNode[],
  edges: CitationEdge[],
  damping = 0.85,
  iterations = 40
): Record<string, NodeCentralityMetrics> {
  const n = nodes.length;
  if (n === 0) return {};

  const nodeMap = new Map(nodes.map((node) => [node.id, node]));
  const inDegree = new Map<string, number>();
  const outDegree = new Map<string, number>();
  const weightedImpact = new Map<string, number>();
  const crossSchool = new Map<string, number>();
  const outgoing = new Map<string, CitationEdge[]>();
  const incoming = new Map<string, CitationEdge[]>();

  for (const node of nodes) {
    inDegree.set(node.id, 0);
    outDegree.set(node.id, 0);
    weightedImpact.set(node.id, 0);
    crossSchool.set(node.id, 0);
    outgoing.set(node.id, []);
    incoming.set(node.id, []);
  }

  for (const edge of edges) {
    if (!nodeMap.has(edge.source) || !nodeMap.has(edge.target)) continue;
    inDegree.set(edge.target, (inDegree.get(edge.target) ?? 0) + 1);
    outDegree.set(edge.source, (outDegree.get(edge.source) ?? 0) + 1);
    weightedImpact.set(edge.source, (weightedImpact.get(edge.source) ?? 0) + edge.weight);
    weightedImpact.set(edge.target, (weightedImpact.get(edge.target) ?? 0) + edge.weight);
    outgoing.get(edge.source)!.push(edge);
    incoming.get(edge.target)!.push(edge);

    if (nodeMap.get(edge.source)!.school !== nodeMap.get(edge.target)!.school) {
      crossSchool.set(edge.source, (crossSchool.get(edge.source) ?? 0) + 1);
      crossSchool.set(edge.target, (crossSchool.get(edge.target) ?? 0) + 1);
    }
  }

  // PageRank over BOTH directions of influence (weighted by historical forward flow)
  let rank = new Map<string, number>(nodes.map((node) => [node.id, 1 / n]));
  for (let it = 0; it < iterations; it++) {
    const next = new Map<string, number>();
    let sinkMass = 0;
    for (const node of nodes) {
      if ((outgoing.get(node.id)?.length ?? 0) === 0) {
        sinkMass += rank.get(node.id) ?? 0;
      }
    }
    for (const node of nodes) {
      let sum = sinkMass / n;
      for (const e of incoming.get(node.id) ?? []) {
        const srcOut = outgoing.get(e.source) ?? [];
        const totalW = srcOut.reduce((s, ed) => s + ed.weight, 0);
        if (totalW > 0) {
          sum += (rank.get(e.source) ?? 0) * (e.weight / totalW);
        }
      }
      next.set(node.id, (1 - damping) / n + damping * sum);
    }
    rank = next;
  }

  const maxRank = Math.max(...Array.from(rank.values()), 1e-9);
  const result: Record<string, NodeCentralityMetrics> = {};
  for (const node of nodes) {
    result[node.id] = {
      id: node.id,
      inDegree: inDegree.get(node.id) ?? 0,
      outDegree: outDegree.get(node.id) ?? 0,
      crossSchoolLinks: crossSchool.get(node.id) ?? 0,
      pageRank: Math.round(((rank.get(node.id) ?? 0) / maxRank) * 100),
      weightedImpact: weightedImpact.get(node.id) ?? 0,
    };
  }
  return result;
}

/** BFS shortest directed path in citation chronology */
export function findGenealogyPath(
  sourceId: string,
  targetId: string,
  edges: CitationEdge[]
): { nodeIds: string[]; edges: CitationEdge[] } | null {
  if (sourceId === targetId) return { nodeIds: [sourceId], edges: [] };
  const adj = new Map<string, CitationEdge[]>();
  for (const e of edges) {
    if (!adj.has(e.source)) adj.set(e.source, []);
    adj.get(e.source)!.push(e);
  }

  const visited = new Set<string>([sourceId]);
  const parentEdge = new Map<string, CitationEdge>();
  const queue: string[] = [sourceId];

  while (queue.length > 0) {
    const cur = queue.shift()!;
    for (const edge of adj.get(cur) ?? []) {
      if (visited.has(edge.target)) continue;
      visited.add(edge.target);
      parentEdge.set(edge.target, edge);
      if (edge.target === targetId) {
        // Reconstruct
        const pathEdges: CitationEdge[] = [];
        const pathNodes: string[] = [targetId];
        let step = targetId;
        while (step !== sourceId) {
          const pe = parentEdge.get(step)!;
          pathEdges.unshift(pe);
          pathNodes.unshift(pe.source);
          step = pe.source;
        }
        return { nodeIds: pathNodes, edges: pathEdges };
      }
      queue.push(edge.target);
    }
  }
  return null;
}

export function getNodeNeighborhood(
  nodeId: string,
  edges: CitationEdge[]
): { ancestors: CitationEdge[]; descendants: CitationEdge[] } {
  return {
    ancestors: edges.filter((e) => e.target === nodeId),
    descendants: edges.filter((e) => e.source === nodeId),
  };
}

export function filterCitationGraph(
  maxYear: number,
  activeSchools: EconomicSchoolId[],
  activeRelations: CitationRelationType[]
): { nodes: CitationNode[]; edges: CitationEdge[] } {
  const schoolSet = new Set(activeSchools);
  const relSet = new Set(activeRelations);
  const nodes = CITATION_NODES.filter(
    (n) => n.year <= maxYear && schoolSet.has(n.school)
  );
  const nodeIdSet = new Set(nodes.map((n) => n.id));
  const edges = CITATION_EDGES.filter(
    (e) =>
      nodeIdSet.has(e.source) &&
      nodeIdSet.has(e.target) &&
      e.year <= maxYear &&
      relSet.has(e.relation)
  );
  return { nodes, edges };
}

/** Build inter-school citation flow links for Sankey visualization */
export function buildSchoolFlowLinks(
  nodes: CitationNode[],
  edges: CitationEdge[]
): Array<{ source: string; target: string; value: number }> {
  const schoolMap = new Map(nodes.map((n) => [n.id, n.school]));
  const schoolLabel = new Map(ECONOMIC_SCHOOLS.map((s) => [s.id, s.label]));
  const counts = new Map<string, number>();

  for (const e of edges) {
    const s = schoolMap.get(e.source);
    const t = schoolMap.get(e.target);
    if (!s || !t || s === t) continue;
    const key = `${s}__${t}`;
    counts.set(key, (counts.get(key) ?? 0) + e.weight);
  }

  return Array.from(counts.entries())
    .map(([key, value]) => {
      const [s, t] = key.split("__") as [EconomicSchoolId, EconomicSchoolId];
      return {
        source: schoolLabel.get(s) ?? s,
        target: schoolLabel.get(t) ?? t,
        value,
      };
    })
    .sort((a, b) => b.value - a.value);
}

/** Historical era milestones for timeline playback narration */
export const HISTORICAL_ERAS = [
  {
    year: 1776,
    label: "1776 · Klasik",
    note: "Adam Smith menerbitkan Wealth of Nations — lahirnya analisis pasar bebas & spesialisasi.",
  },
  {
    year: 1890,
    label: "1890 · Neoklasik",
    note: "Cournot, Walras, dan Marshall mematematisasi penawaran–permintaan dan ekuilibrium umum.",
  },
  {
    year: 1937,
    label: "1937 · Revolusi Keynes",
    note: "Depresi Besar memicu lahirnya General Theory Keynes dan sintesis IS–LM oleh Hicks.",
  },
  {
    year: 1962,
    label: "1962 · Sintesis Terbuka",
    note: "Solow, Phillips, Nash, dan Mundell–Fleming memperluas makro, pertumbuhan, dan teori permainan.",
  },
  {
    year: 1977,
    label: "1977 · Kritik Rasional",
    note: "Stagflasi memicu kebangkitan Monetarisme Friedman, Kritik Lucas, dan inkonsistensi waktu.",
  },
  {
    year: 1993,
    label: "1993 · RBC & Taylor",
    note: "Siklus Bisnis Riil membangun mikrofondasi stokastik sementara Taylor merumuskan aturan suku bunga.",
  },
  {
    year: 2018,
    label: "2018 · DSGE & HANK",
    note: "Keynesian Baru menyatukan DSGE modern, estimasi Bayesian, friksi finansial, hingga agen heterogen HANK.",
  },
];
