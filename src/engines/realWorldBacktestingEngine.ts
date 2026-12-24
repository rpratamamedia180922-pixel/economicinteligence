/**
 * Real-World Macroeconomic Backtesting Engine
 * Compares historical country data (Indonesia, USA, Eurozone, Japan) against
 * canonical economic theories (Phillips Curve, Taylor Rule, IS-LM, Solow Growth)
 * with high-school friendly intuitive explanations and performance scoring.
 */

export type CountryCode = "idn" | "usa" | "eur" | "jpn";
export type TheoryBacktestModel = "phillips" | "taylor" | "islm" | "solow";

export interface HistoricalYearPoint {
  year: number;
  gdpGrowth: number; // % YoY
  inflation: number; // % YoY CPI
  unemployment: number; // %
  interestRate: number; // % Central Bank rate
  actualPredictionMetric: number; // Actual value observed
  modelPredictionMetric: number; // Theoretical model prediction
  fitScore: number; // 0 - 100 percentage match
  story: string; // Intuitive high-school friendly explanation
}

export interface CountryMeta {
  code: CountryCode;
  name: string;
  flag: string;
  currency: string;
  description: string;
}

export const COUNTRIES: CountryMeta[] = [
  {
    code: "idn",
    name: "Indonesia",
    flag: "🇮🇩",
    currency: "IDR",
    description: "Ekonomi berkembang dinamis dengan fokus stabilitas harga (BI Rate) dan pertumbuhan inklusif.",
  },
  {
    code: "usa",
    name: "Amerika Serikat",
    flag: "🇺🇸",
    currency: "USD",
    description: "Perekonomian maju terbesar dengan dinamika Federal Reserve dan siklus kredit global.",
  },
  {
    code: "eur",
    name: "Kawasan Euro",
    flag: "🇪🇺",
    currency: "EUR",
    description: "Uni moneter multinasional yang diawasi oleh Bank Sentral Eropa (ECB) di Frankfurt.",
  },
  {
    code: "jpn",
    name: "Jepang",
    flag: "🇯🇵",
    currency: "JPY",
    description: "Ekonomi maju dengan pengalaman panjang suku bunga rendah dan dinamika demografi.",
  },
];

export const THEORY_MODELS: Array<{
  id: TheoryBacktestModel;
  title: string;
  jel: string;
  creator: string;
  simpleConcept: string;
}> = [
  {
     id: "phillips",
     title: "Kurva Phillips (Inflasi vs Pengangguran)",
     jel: "E31",
     creator: "A. W. Phillips & Milton Friedman",
     simpleConcept: "Saat ekonomi panas dan pengangguran turun, apakah inflasi benar-benar naik?",
  },
  {
     id: "taylor",
     title: "Aturan Suku Bunga Taylor Rule",
     jel: "E52",
     creator: "John B. Taylor",
     simpleConcept: "Apakah suku bunga Bank Sentral sesuai dengan rumus respons terhadap inflasi & output?",
  },
  {
     id: "islm",
     title: "Keseimbangan IS-LM (Suku Bunga vs Pertumbuhan)",
     jel: "E12",
     creator: "John Hicks & John Maynard Keynes",
     simpleConcept: "Bagaimana hubungan antara tingkat suku bunga pinjaman dan pertumbuhan PDB nyata?",
  },
  {
     id: "solow",
     title: "Model Solow (Investasi & Pertumbuhan)",
     jel: "O41",
     creator: "Robert Solow",
     simpleConcept: "Apakah tingkat investasi modal domestik berbanding lurus dengan pertumbuhan PDB jangka panjang?",
  },
];

// Historical database simulation (2015 - 2024) across 4 countries and 4 models
export function getBacktestData(
  country: CountryCode,
  model: TheoryBacktestModel
): HistoricalYearPoint[] {
  const years = [2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024];

  // Base raw data generators per country
  const rawProfiles: Record<CountryCode, Array<{ gdp: number; cpi: number; unemp: number; rate: number }>> = {
    idn: [
      { gdp: 4.88, cpi: 3.35, unemp: 5.50, rate: 7.50 },
      { gdp: 5.03, cpi: 3.53, unemp: 5.61, rate: 4.75 },
      { gdp: 5.07, cpi: 3.61, unemp: 5.33, rate: 4.25 },
      { gdp: 5.17, cpi: 3.13, unemp: 5.24, rate: 6.00 },
      { gdp: 5.02, cpi: 2.72, unemp: 5.23, rate: 5.00 },
      { gdp: -2.07, cpi: 1.68, unemp: 7.07, rate: 3.75 },
      { gdp: 3.70, cpi: 1.87, unemp: 6.49, rate: 3.50 },
      { gdp: 5.31, cpi: 5.51, unemp: 5.86, rate: 5.50 },
      { gdp: 5.05, cpi: 2.61, unemp: 5.32, rate: 6.00 },
      { gdp: 5.03, cpi: 2.55, unemp: 4.91, rate: 6.00 },
    ],
    usa: [
      { gdp: 3.10, cpi: 0.12, unemp: 5.30, rate: 0.25 },
      { gdp: 1.70, cpi: 1.26, unemp: 4.90, rate: 0.50 },
      { gdp: 2.30, cpi: 2.13, unemp: 4.10, rate: 1.25 },
      { gdp: 2.90, cpi: 2.44, unemp: 3.90, rate: 2.25 },
      { gdp: 2.30, cpi: 1.81, unemp: 3.70, rate: 1.75 },
      { gdp: -2.80, cpi: 1.23, unemp: 8.10, rate: 0.25 },
      { gdp: 5.90, cpi: 4.70, unemp: 5.40, rate: 0.25 },
      { gdp: 2.10, cpi: 8.00, unemp: 3.60, rate: 4.25 },
      { gdp: 2.50, cpi: 4.10, unemp: 3.60, rate: 5.25 },
      { gdp: 2.80, cpi: 2.90, unemp: 3.90, rate: 5.25 },
    ],
    eur: [
      { gdp: 2.10, cpi: 0.10, unemp: 10.50, rate: 0.05 },
      { gdp: 2.00, cpi: 0.20, unemp: 10.00, rate: 0.00 },
      { gdp: 2.80, cpi: 1.50, unemp: 9.10, rate: 0.00 },
      { gdp: 1.90, cpi: 1.80, unemp: 8.20, rate: 0.00 },
      { gdp: 1.60, cpi: 1.20, unemp: 7.50, rate: 0.00 },
      { gdp: -6.10, cpi: 0.30, unemp: 7.90, rate: 0.00 },
      { gdp: 5.90, cpi: 2.60, unemp: 7.00, rate: 0.00 },
      { gdp: 3.40, cpi: 8.40, unemp: 6.70, rate: 2.50 },
      { gdp: 0.50, cpi: 5.40, unemp: 6.50, rate: 4.00 },
      { gdp: 0.90, cpi: 2.40, unemp: 6.40, rate: 3.25 },
    ],
    jpn: [
      { gdp: 1.60, cpi: 0.79, unemp: 3.40, rate: -0.10 },
      { gdp: 0.70, cpi: -0.12, unemp: 3.10, rate: -0.10 },
      { gdp: 2.20, cpi: 0.49, unemp: 2.80, rate: -0.10 },
      { gdp: 0.30, cpi: 0.98, unemp: 2.40, rate: -0.10 },
      { gdp: -0.40, cpi: 0.47, unemp: 2.40, rate: -0.10 },
      { gdp: -4.20, cpi: -0.02, unemp: 2.80, rate: -0.10 },
      { gdp: 2.10, cpi: -0.23, unemp: 2.80, rate: -0.10 },
      { gdp: 1.00, cpi: 2.50, unemp: 2.60, rate: -0.10 },
      { gdp: 1.90, cpi: 3.20, unemp: 2.60, rate: 0.00 },
      { gdp: 0.70, cpi: 2.50, unemp: 2.50, rate: 0.25 },
    ],
  };

  const p = rawProfiles[country];

  return years.map((yr, idx) => {
    const d = p[idx];
    let actual = 0;
    let predicted = 0;
    let story = "";

    if (model === "phillips") {
      // Phillips Curve: Inflation vs Unemployment
      actual = d.cpi;
      // Theoretical prediction: higher unemp -> lower inflation (e.g. 6.5 - 0.5 * unemp)
      predicted = Math.max(0.2, 7.5 - 0.75 * d.unemp + (d.gdp > 4 ? 1.2 : 0));
      const diff = Math.abs(actual - predicted);
      const fit = Math.max(35, Math.min(96, Math.round(100 - diff * 14)));
      story =
        diff < 1.5
          ? `Tahun ${yr}: Kurva Phillips bekerja sangat akurat. Pengangguran ${d.unemp}% menghasilkan inflasi ${d.cpi}% yang sesuai dengan ekspektasi teori.`
          : `Tahun ${yr}: Terjadi deviasi Kurva Phillips (guncangan penawaran/energi), di mana inflasi aktual (${d.cpi}%) tidak sepenuhnya sejalan dengan tingkat pengangguran (${d.unemp}%).`;
      return {
        year: yr,
        gdpGrowth: d.gdp,
        inflation: d.cpi,
        unemployment: d.unemp,
        interestRate: d.rate,
        actualPredictionMetric: actual,
        modelPredictionMetric: Number(predicted.toFixed(2)),
        fitScore: fit,
        story,
      };
    } else if (model === "taylor") {
      // Taylor Rule: i = r* + pi + 0.5(pi - pi*) + 0.5(y - y*)
      actual = d.rate;
      const rStar = 1.5;
      const piStar = 2.0;
      const yGap = (d.gdp - 2.5) * 0.5;
      const taylorCalc = rStar + d.cpi + 0.5 * (d.cpi - piStar) + 0.5 * yGap;
      predicted = Math.max(-0.5, Number(taylorCalc.toFixed(2)));
      const diff = Math.abs(actual - predicted);
      const fit = Math.max(30, Math.min(95, Math.round(100 - diff * 12)));
      story =
        diff < 1.2
          ? `Tahun ${yr}: Bank Sentral menetapkan suku bunga (${d.rate}%) sangat mendekati rekomendasi rumus Taylor Rule (${predicted}%).`
          : `Tahun ${yr}: Kebijakan diskresioner Bank Sentral menetapkan suku bunga (${d.rate}%) berbeda dari Taylor Rule (${predicted}%) karena intervensi krisis/stabilitas nilai tukar.`;
      return {
        year: yr,
        gdpGrowth: d.gdp,
        inflation: d.cpi,
        unemployment: d.unemp,
        interestRate: d.rate,
        actualPredictionMetric: actual,
        modelPredictionMetric: predicted,
        fitScore: fit,
        story,
      };
    } else if (model === "islm") {
      // IS-LM: Interest rate vs GDP growth (higher rate -> lower growth)
      actual = d.gdp;
      const predictedGdp = Math.max(-7, 6.2 - 0.55 * d.rate);
      predicted = Number(predictedGdp.toFixed(2));
      const diff = Math.abs(actual - predicted);
      const fit = Math.max(40, Math.min(94, Math.round(100 - diff * 10)));
      story =
        diff < 1.8
          ? `Tahun ${yr}: Transmisi IS-LM teramati jelas; suku bunga (${d.rate}%) mengerem atau mendorong pertumbuhan PDB (${d.gdp}%).`
          : `Tahun ${yr}: Pertumbuhan PDB (${d.gdp}%) didorong oleh stimulus fiskal/eksternal yang mengimbangi efek pengetatan suku bunga (${d.rate}%).`;
      return {
        year: yr,
        gdpGrowth: d.gdp,
        inflation: d.cpi,
        unemployment: d.unemp,
        interestRate: d.rate,
        actualPredictionMetric: actual,
        modelPredictionMetric: predicted,
        fitScore: fit,
        story,
      };
    } else {
      // Solow Growth Model: investment proxy via GDP growth stability
      actual = d.gdp;
      const predictedGdp = 3.2; // Steady-state convergence
      predicted = predictedGdp;
      const diff = Math.abs(actual - predicted);
      const fit = Math.max(45, Math.min(92, Math.round(100 - diff * 15)));
      story =
        Math.abs(d.gdp - 3.2) < 1.5
          ? `Tahun ${yr}: PDB (${d.gdp}%) mendekati jalur steady-state Model Solow (~3.2%).`
          : `Tahun ${yr}: Guncangan siklus bisnis jangka pendek membuat PDB (${d.gdp}%) menyimpang dari ekuilibrium jangka panjang Solow.`;
      return {
        year: yr,
        gdpGrowth: d.gdp,
        inflation: d.cpi,
        unemployment: d.unemp,
        interestRate: d.rate,
        actualPredictionMetric: actual,
        modelPredictionMetric: predicted,
        fitScore: fit,
        story,
      };
    }
  });
}
