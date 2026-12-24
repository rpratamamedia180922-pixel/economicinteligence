import { useMemo, useState } from "react";
import * as echarts from "echarts";
import { Award, BarChart3, CheckCircle2, Globe, RefreshCcw, Sliders, Zap } from "lucide-react";
import { ChartContainer, TERMINAL_CHART_BASE } from "./ChartContainer";
import { KpiCard } from "./UiPrimitives";
import {
  COUNTRIES,
  CountryCode,
  TheoryBacktestModel,
  THEORY_MODELS,
  getBacktestData,
} from "../engines/realWorldBacktestingEngine";

export function RealWorldBacktestingSimulator() {
  const [selectedCountry, setSelectedCountry] = useState<CountryCode>("idn");
  const [selectedModel, setSelectedModel] = useState<TheoryBacktestModel>("phillips");
  const [selectedYearIndex, setSelectedYearIndex] = useState<number>(9); // 2024 default

  const countryMeta = COUNTRIES.find((c) => c.code === selectedCountry) ?? COUNTRIES[0];
  const modelMeta = THEORY_MODELS.find((m) => m.id === selectedModel) ?? THEORY_MODELS[0];

  const seriesData = useMemo(
    () => getBacktestData(selectedCountry, selectedModel),
    [selectedCountry, selectedModel]
  );

  const activePoint = seriesData[Math.min(selectedYearIndex, seriesData.length - 1)] ?? seriesData[0];

  const avgFitScore = useMemo(
    () => Math.round(seriesData.reduce((acc, curr) => acc + curr.fitScore, 0) / seriesData.length),
    [seriesData]
  );

  const backtestChartOption = useMemo<echarts.EChartsCoreOption>(() => {
    const years = seriesData.map((s) => String(s.year));
    const actuals = seriesData.map((s) => s.actualPredictionMetric);
    const models = seriesData.map((s) => s.modelPredictionMetric);

    const actualName =
      selectedModel === "phillips"
        ? "Inflasi Aktual (%)"
        : selectedModel === "taylor"
        ? "Suku Bunga Aktual BI/Fed (%)"
        : selectedModel === "islm"
        ? "Pertumbuhan PDB Aktual (%)"
        : "PDB Aktual (%)";

    const modelName =
      selectedModel === "phillips"
        ? "Prediksi Kurva Phillips (%)"
        : selectedModel === "taylor"
        ? "Rekomendasi Taylor Rule (%)"
        : selectedModel === "islm"
        ? "Prediksi Suku Bunga IS-LM (%)"
        : "Steady-State Solow (~3.2%)";

    return {
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { fontSize: 10, color: "#4A4640" } },
      grid: { top: 38, left: 44, right: 24, bottom: 28, containLabel: true },
      xAxis: {
        type: "category",
        data: years,
        axisLabel: { fontSize: 10, color: "#59554E" },
      },
      yAxis: {
        type: "value",
        name: "Persen (%)",
        splitLine: { lineStyle: { color: "#D6D1C7", type: "dashed" } },
      },
      series: [
        {
          name: actualName,
          type: "line",
          smooth: true,
          data: actuals,
          lineStyle: { width: 3, color: "#E3120B" },
          itemStyle: { color: "#E3120B" },
          showSymbol: true,
        },
        {
          name: modelName,
          type: "line",
          smooth: true,
          data: models,
          lineStyle: { width: 3, color: "#006BA2", type: "dashed" },
          itemStyle: { color: "#006BA2" },
          showSymbol: true,
        },
      ],
    };
  }, [seriesData, selectedModel]);

  return (
    <section
      className="glass-bento p-5 space-y-5"
      aria-label="Simulator Backtesting Data Nyata Teori Ekonomi"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E6E2DA] pb-4">
        <div className="max-w-3xl">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium text-[#59554E]">
            <span>Simulasi Uji Data Nyata (Backtesting)</span>
            <span aria-hidden="true">·</span>
            <span>Literasi Ekonomi &amp; Analisis Empiris</span>
            <span aria-hidden="true">·</span>
            <span>Periode 2015–2024</span>
          </div>
          <h3 className="mt-1 font-serif text-xl font-bold leading-snug text-[#121212]">
            Simulator Backtesting Teori Ekonomi dengan Data Nyata Negara
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-[#59554E]">
            Uji seberapa akurat prediksi teori ekonomi klasik &amp; modern (Kurva Phillips, Taylor Rule, IS-LM, Solow) saat dihadapkan pada data historis nyata Indonesia, AS, Kawasan Euro, dan Jepang.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setSelectedCountry("idn");
            setSelectedModel("phillips");
            setSelectedYearIndex(9);
          }}
          className="inline-flex items-center gap-1.5 rounded-md border border-[#D6D1C7] bg-white px-3 py-1.5 text-xs font-semibold text-[#121212] hover:border-[#E3120B] hover:text-[#E3120B] whitespace-nowrap shrink-0"
        >
          <RefreshCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Reset Simulasi
        </button>
      </div>

      {/* Country & Theory Selector Strips */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-start">
        {/* Country Selector */}
        <div className="space-y-2 lg:col-span-6">
          <label className="text-xs font-semibold text-[#121212] block">
            1. Pilih Negara Observasi:
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {COUNTRIES.map((c) => {
              const active = c.code === selectedCountry;
              return (
                <button
                  key={c.code}
                  type="button"
                  onClick={() => setSelectedCountry(c.code)}
                  className={`flex flex-col items-center justify-center rounded-lg border p-3 text-center transition-all ${
                    active
                      ? "border-[#E3120B] bg-[#FEF2F2] shadow-sm ring-1 ring-[#E3120B]/20"
                      : "border-[#D6D1C7] bg-white hover:border-[#121212]"
                  }`}
                >
                  <span className="text-2xl">{c.flag}</span>
                  <span className="mt-1 font-serif text-xs font-bold text-[#121212]">{c.name}</span>
                  <span className="text-[10px] text-[#59554E]">{c.currency}</span>
                </button>
              );
            })}
          </div>
          <p className="text-[11px] text-[#59554E]">{countryMeta.description}</p>
        </div>

        {/* Theory Model Selector */}
        <div className="space-y-2 lg:col-span-6">
          <label className="text-xs font-semibold text-[#121212] block">
            2. Pilih Teori Ekonomi yang Diuji:
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {THEORY_MODELS.map((m) => {
              const active = m.id === selectedModel;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSelectedModel(m.id)}
                  className={`flex flex-col justify-between rounded-lg border p-3 text-left transition-all ${
                    active
                      ? "border-[#006BA2] bg-[#EFF6FF] shadow-sm ring-1 ring-[#006BA2]/20"
                      : "border-[#D6D1C7] bg-white hover:border-[#121212]"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between text-[10px] text-[#59554E]">
                      <span>JEL {m.jel}</span>
                      <span className="font-semibold text-[#006BA2]">{m.creator}</span>
                    </div>
                    <h4 className="mt-1 font-serif text-xs font-bold text-[#121212] leading-snug">
                      {m.title}
                    </h4>
                  </div>
                  <p className="mt-2 text-[10px] text-[#59554E] italic">
                    "{m.simpleConcept}"
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* KPI Summary Row */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <KpiCard
          title={`Akurasi Kecocokan Teori (${countryMeta.name})`}
          value={`${avgFitScore}%`}
          deltaText={avgFitScore >= 75 ? "Kecocokan Tinggi" : "Moderat / Guncangan"}
          deltaTone={avgFitScore >= 75 ? "positive" : "warning"}
          meta={[`Model: ${modelMeta.title}`]}
        />
        <KpiCard
          title={`Tahun Terpilih: ${activePoint.year}`}
          value={`Fit: ${activePoint.fitScore}%`}
          deltaText={`PDB ${activePoint.gdpGrowth}%`}
          deltaTone="neutral"
          meta={[`Inflasi: ${activePoint.inflation}%`, `Suku Bunga: ${activePoint.interestRate}%`]}
        />
        <KpiCard
          title="Status Literasi Ekonomi"
          value={activePoint.fitScore >= 75 ? "Sesuai Teori" : "Anomali / Shock"}
          deltaText={countryMeta.flag}
          deltaTone={activePoint.fitScore >= 75 ? "positive" : "negative"}
          meta={["Analisis intuitif tingkat menengah"]}
        />
      </div>

      {/* Main Backtesting Chart & Story Inspector */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
        <div className="space-y-4 lg:col-span-8">
          <ChartContainer
            title={`Backtesting ${modelMeta.title} (${countryMeta.name}, 2015–2024)`}
            subtitle="Garis merah menunjukkan data aktual historis; garis putus-putus biru menunjukkan prediksi teoretis."
            option={backtestChartOption}
            height={340}
          />

          {/* Year Scrubber Strip */}
          <div className="rounded-lg border border-[#D6D1C7] bg-[#FAF8F4] p-4 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="backtest-year-slider" className="font-semibold text-[#121212]">
                Inspeksi Tahun Spesifik ({activePoint.year})
              </label>
              <span className="font-mono-tabular font-bold text-[#E3120B]">
                Kecocokan: {activePoint.fitScore}%
              </span>
            </div>
            <input
              id="backtest-year-slider"
              type="range"
              min={0}
              max={seriesData.length - 1}
              step={1}
              value={selectedYearIndex}
              onChange={(e) => setSelectedYearIndex(Number(e.target.value))}
              className="w-full accent-[#E3120B]"
            />
            <div className="flex justify-between font-mono-tabular text-[10px] text-[#59554E]">
              {seriesData.map((s, idx) => (
                <button
                  key={s.year}
                  type="button"
                  onClick={() => setSelectedYearIndex(idx)}
                  className={`px-1 py-0.5 rounded font-semibold ${
                    selectedYearIndex === idx ? "bg-[#121212] text-white" : "hover:text-[#121212]"
                  }`}
                >
                  {s.year}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Narrative & Story Explanation Card */}
        <div className="rounded-lg border border-[#D6D1C7] bg-white p-5 space-y-4 lg:col-span-4">
          <div className="flex items-center gap-2 border-b border-[#E6E2DA] pb-3">
            <div className="w-8 h-8 rounded-lg bg-[#E3120B]/10 flex items-center justify-center text-[#E3120B]">
              <Globe className="w-4 h-4" />
            </div>
            <div>
              <span className="text-[11px] uppercase tracking-wider font-semibold text-[#E3120B]">
                {countryMeta.flag} Analisis Naratif {activePoint.year}
              </span>
              <h4 className="font-serif text-sm font-bold text-[#121212]">
                Mengapa Teori Ini Berhasil / Menyimpang?
              </h4>
            </div>
          </div>

          <p className="text-xs leading-relaxed text-[#3F3D39] bg-[#FAF8F4] p-3.5 rounded-xl border border-[#D6D1C7]">
            {activePoint.story}
          </p>

          <div className="space-y-2 text-xs border-t border-[#E6E2DA] pt-3">
            <div className="font-bold text-[#121212]">Indikator Makro {activePoint.year}:</div>
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded border border-[#E6E2DA] bg-[#FAF8F4] p-2.5">
                <span className="text-[10px] text-[#59554E] block">Pertumbuhan PDB</span>
                <span className="font-mono-tabular font-bold text-[#006BA2] text-sm">
                  {activePoint.gdpGrowth}%
                </span>
              </div>
              <div className="rounded border border-[#E6E2DA] bg-[#FAF8F4] p-2.5">
                <span className="text-[10px] text-[#59554E] block">Inflasi CPI YoY</span>
                <span className="font-mono-tabular font-bold text-[#E3120B] text-sm">
                  {activePoint.inflation}%
                </span>
              </div>
              <div className="rounded border border-[#E6E2DA] bg-[#FAF8F4] p-2.5">
                <span className="text-[10px] text-[#59554E] block">Tingkat Pengangguran</span>
                <span className="font-mono-tabular font-bold text-[#121212] text-sm">
                  {activePoint.unemployment}%
                </span>
              </div>
              <div className="rounded border border-[#E6E2DA] bg-[#FAF8F4] p-2.5">
                <span className="text-[10px] text-[#59554E] block">Suku Bunga Acuan</span>
                <span className="font-mono-tabular font-bold text-[#146C43] text-sm">
                  {activePoint.interestRate}%
                </span>
              </div>
            </div>
          </div>

          <div className="p-3 bg-[#EAF5F0] border border-[#146C43]/30 rounded-xl flex items-start gap-2.5 text-xs text-[#146C43]">
            <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
            <div>
              <span className="font-bold block mb-0.5">Pesan Literasi Ekonomi:</span>
              <span>
                Model ekonomi adalah alat penyederhanaan realitas. Deviasi data nyata mengajarkan kita bahwa guncangan eksternal (seperti pandemi atau disrupsi energi) sering memodifikasi hubungan teoretis murni.
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
