import { useMemo, useState } from "react";
import * as echarts from "echarts";
import {
  Bookmark,
  Globe,
  Home,
  RotateCcw,
  Save,
  Sliders,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { ChartContainer, TERMINAL_CHART_BASE } from "./ChartContainer";
import { KpiCard } from "./UiPrimitives";
import {
  DEFAULT_HOUSING_PARAMS,
  HOUSING_CASE_STUDIES,
  HOUSING_PRESETS,
  HousingCaseStudy,
  HousingMarketStatus,
  HousingMortgageParams,
  SavedHousingScenario,
  buildMortgageRateSweep,
  buildTenorLtvSweep,
  buildZoningSubsidySweep,
  clearHousingScenarios,
  deleteHousingScenario,
  loadSavedHousingScenarios,
  runHousingMortgageSimulation,
  saveHousingScenario,
} from "../engines/housingMortgageEngine";

type HousingTab = "dynamics" | "sensitivity" | "cases" | "scenarios";
type TimelineMode = "price_backlog" | "stock_growth";
type GlobalMode = "pir_burden" | "supply_affordability";

function statusColor(status: HousingMarketStatus): string {
  if (status === "Pasar Terjangkau & Backlog Menyusut") return "#146C43";
  if (status === "Keseimbangan Transisi Terkendali") return "#006BA2";
  if (status === "Inflasi Harga & Ketimpangan Keterjangkauan") return "#B45309";
  return "#E3120B";
}

function statusTone(
  status: HousingMarketStatus
): "positive" | "negative" | "warning" | "neutral" {
  if (status === "Pasar Terjangkau & Backlog Menyusut") return "positive";
  if (status === "Keseimbangan Transisi Terkendali") return "neutral";
  if (status === "Inflasi Harga & Ketimpangan Keterjangkauan") return "warning";
  return "negative";
}

interface SliderSpec {
  key: keyof HousingMortgageParams;
  label: string;
  min: number;
  max: number;
  step: number;
  unit: string;
  hint: string;
}

const CREDIT_DEMAND_SLIDERS: SliderSpec[] = [
  {
    key: "mortgageInterestRate",
    label: "Suku Bunga Dasar KPR Pasar",
    min: 3.0,
    max: 14.0,
    step: 0.5,
    unit: "%",
    hint: "Mengatur biaya cicilan bulanan sekaligus tingkat kapitalisasi harga properti DiPasquale–Wheaton.",
  },
  {
    key: "ltvCapPct",
    label: "Batas Maksimum LTV (Kredit/Agunan)",
    min: 60,
    max: 95,
    step: 1,
    unit: "%",
    hint: "Uang muka rendah memperluas akses awal, namun meningkatkan risiko kredit macet bila harga terkoreksi.",
  },
  {
    key: "flppSubsidyAllocation",
    label: "Porsi Subsidi KPR (FLPP / Tapera)",
    min: 0,
    max: 60,
    step: 2,
    unit: "%",
    hint: "Subsidi bunga/uang muka MBR; rawan memicu kenaikan harga jika zonasi pasokan tidak lentur.",
  },
  {
    key: "mortgageTenorYears",
    label: "Tenor Rata-Rata KPR",
    min: 10,
    max: 35,
    step: 1,
    unit: "thn",
    hint: "Memperpanjang tenor meringankan cicilan bulanan, tetapi memperbesar total bunga kumulatif.",
  },
  {
    key: "urbanHouseholdIncomeGrowth",
    label: "Pertumbuhan Pendapatan Rumah Tangga",
    min: 1.0,
    max: 9.0,
    step: 0.5,
    unit: "%/thn",
    hint: "Kenaikan upah riil pekerja kota yang menopang daya beli & ketahanan bayar cicilan.",
  },
];

const SUPPLY_ZONING_SLIDERS: SliderSpec[] = [
  {
    key: "zoningSupplyElasticity",
    label: "Elastisitas Zonasi, KLB & Izin Lahan",
    min: 15,
    max: 95,
    step: 1,
    unit: "poin",
    hint: "Kemudahan izin vertikal dan kepadatan tinggi agar permintaan subsidi berubah menjadi unit fisik baru.",
  },
  {
    key: "todTransitConnectivity",
    label: "Konektivitas Hunian Berbasis Transit (TOD)",
    min: 10,
    max: 95,
    step: 1,
    unit: "poin",
    hint: "Integrasi apartemen/rusun dengan MRT, LRT & KRL yang memangkas ongkos komuter harian.",
  },
  {
    key: "publicRentalShare",
    label: "Pangsa Rusunawa & Sewa Publik",
    min: 5,
    max: 70,
    step: 1,
    unit: "%",
    hint: "Porsi hunian sewa terjangkau milik pemda/koperasi (model Singapura HDB & Wina).",
  },
  {
    key: "landSpeculationTax",
    label: "Pajak Lahan Menganggur & Spekulasi",
    min: 0,
    max: 10,
    step: 0.5,
    unit: "%",
    hint: "Disinsentif penimbunan bank tanah kosong dan pembelian properti spekulatif tanpa dihuni.",
  },
  {
    key: "constructionCostInflation",
    label: "Inflasi Material & Biaya Konstruksi",
    min: 1.5,
    max: 12.0,
    step: 0.5,
    unit: "%/thn",
    hint: "Kenaikan harga semen, baja, dan upah tukang yang menekan margin pengembang (Tobin's Q).",
  },
];

export function HousingMortgageSimulator() {
  const [activeTab, setActiveTab] = useState<HousingTab>("dynamics");
  const [selectedCaseId, setSelectedCaseId] = useState<string>(
    HOUSING_CASE_STUDIES[0].id
  );
  const [params, setParams] = useState<HousingMortgageParams>({
    ...DEFAULT_HOUSING_PARAMS,
  });
  const [timelineMode, setTimelineMode] =
    useState<TimelineMode>("price_backlog");
  const [globalMode, setGlobalMode] = useState<GlobalMode>("pir_burden");
  const [savedScenarios, setSavedScenarios] = useState<SavedHousingScenario[]>(
    () => loadSavedHousingScenarios()
  );
  const [scenarioName, setScenarioName] = useState<string>("");
  const [statusNotice, setStatusNotice] = useState<{
    text: string;
    tone: "info" | "warn";
  } | null>(null);

  const activeCase =
    HOUSING_CASE_STUDIES.find((c) => c.id === selectedCaseId) ??
    HOUSING_CASE_STUDIES[0];

  const result = useMemo(
    () => runHousingMortgageSimulation(params),
    [params]
  );

  const rateSweep = useMemo(
    () => (activeTab === "sensitivity" ? buildMortgageRateSweep(params) : []),
    [activeTab, params]
  );

  const zoningSweep = useMemo(
    () => (activeTab === "sensitivity" ? buildZoningSubsidySweep(params) : []),
    [activeTab, params]
  );

  const tenorSweep = useMemo(
    () => (activeTab === "sensitivity" ? buildTenorLtvSweep(params) : []),
    [activeTab, params]
  );

  const globalBenchmarks = useMemo(() => {
    return HOUSING_CASE_STUDIES.map((cs) => ({
      cs,
      sim: runHousingMortgageSimulation(cs.defaultParams),
    }));
  }, []);

  const handleSelectCase = (id: string) => {
    const next = HOUSING_CASE_STUDIES.find((c) => c.id === id);
    if (!next) return;
    setSelectedCaseId(id);
    setParams({ ...next.defaultParams });
    setStatusNotice({
      text: `Studi kasus ${next.shortLabel} dimuat (${next.categoryTag}).`,
      tone: "info",
    });
  };

  const handleApplyPreset = (presetId: string) => {
    const preset = HOUSING_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setParams({ ...preset.params });
    setStatusNotice({
      text: `Prasetel "${preset.label}" diterapkan ke simulator pasar perumahan.`,
      tone: "info",
    });
  };

  const handleReset = () => {
    setSelectedCaseId(HOUSING_CASE_STUDIES[0].id);
    setParams({ ...DEFAULT_HOUSING_PARAMS });
    setStatusNotice({
      text: "Parameter dikembalikan ke basis Jabodetabek & KPR FLPP Indonesia.",
      tone: "info",
    });
  };

  const handleLoadCase = (cs: HousingCaseStudy) => {
    setSelectedCaseId(cs.id);
    setParams({ ...cs.defaultParams });
    setActiveTab("dynamics");
    setStatusNotice({
      text: `Studi kasus ${cs.episode} dimuat ke panggung simulasi.`,
      tone: "info",
    });
  };

  const handleSaveScenario = () => {
    const trimmed = scenarioName.trim();
    if (!trimmed) {
      setStatusNotice({
        text: "Masukkan nama skenario terlebih dahulu sebelum menyimpan.",
        tone: "warn",
      });
      return;
    }
    const next = saveHousingScenario(trimmed, activeCase, params, result);
    setSavedScenarios(next);
    setScenarioName("");
    setStatusNotice({
      text: `Skenario "${trimmed}" tersimpan (${next.length}/6 slot terisi).`,
      tone: "info",
    });
  };

  const handleLoadScenario = (sc: SavedHousingScenario) => {
    setSelectedCaseId(sc.caseId);
    setParams({ ...sc.params });
    setActiveTab("dynamics");
    setStatusNotice({
      text: `Skenario "${sc.name}" dimuat kembali ke simulator.`,
      tone: "info",
    });
  };

  // Tab 1 Chart A: 12-Year Trajectory
  const timelineChartOption = useMemo<echarts.EChartsCoreOption>(() => {
    const labels = result.timeline.map((t) => t.label);
    const isPrice = timelineMode === "price_backlog";
    return {
      ...TERMINAL_CHART_BASE,
      legend: {
        top: 0,
        right: 0,
        itemWidth: 12,
        itemHeight: 8,
        textStyle: { fontSize: 10.5, color: "#3F3D39" },
      },
      grid: { top: 38, left: 48, right: 48, bottom: 24, containLabel: true },
      xAxis: {
        type: "category",
        data: labels,
        axisLine: { lineStyle: { color: "#D6D1C7" } },
        axisLabel: { color: "#59554E", fontSize: 11 },
      },
      yAxis: isPrice
        ? [
            {
              type: "value",
              name: "Indeks Harga (100)",
              nameTextStyle: { color: "#006BA2", fontSize: 10 },
              splitLine: { lineStyle: { color: "#EDE9E0" } },
              axisLabel: { color: "#006BA2", fontSize: 11 },
            },
            {
              type: "value",
              name: "Backlog Terkikis (%)",
              nameTextStyle: { color: "#146C43", fontSize: 10 },
              splitLine: { show: false },
              axisLabel: { color: "#146C43", fontSize: 11 },
            },
          ]
        : [
            {
              type: "value",
              name: "Indeks Stok (Thn 1 = 100)",
              nameTextStyle: { color: "#59554E", fontSize: 10 },
              splitLine: { lineStyle: { color: "#EDE9E0" } },
              axisLabel: { color: "#59554E", fontSize: 11 },
            },
          ],
      series: isPrice
        ? [
            {
              name: "Indeks Harga Rumah Riil — Kebijakan Aktif",
              type: "line",
              smooth: true,
              lineStyle: { width: 2.5, color: "#006BA2" },
              itemStyle: { color: "#006BA2" },
              data: result.timeline.map((t) => t.realHousePriceIdx),
            },
            {
              name: "Baseline Status Quo Zonasi Kaku",
              type: "line",
              smooth: true,
              lineStyle: { width: 2, type: "dashed", color: "#E3120B" },
              itemStyle: { color: "#E3120B" },
              data: result.timeline.map((t) => t.rigidZoningPriceIdx),
            },
            {
              name: "Akumulasi Backlog Teratasi (%)",
              type: "bar",
              yAxisIndex: 1,
              barMaxWidth: 18,
              itemStyle: { color: "rgba(20, 108, 67, 0.3)" },
              data: result.timeline.map((t) => t.cumulativeBacklogClearedPct),
            },
          ]
        : [
            {
              name: "Stok Hunian — Kebijakan Aktif",
              type: "line",
              smooth: true,
              lineStyle: { width: 2.5, color: "#146C43" },
              itemStyle: { color: "#146C43" },
              areaStyle: { color: "rgba(20, 108, 67, 0.09)" },
              data: result.timeline.map((t) => t.housingStockIdx),
            },
            {
              name: "Stok Tanpa Reformasi Zonasi",
              type: "line",
              smooth: true,
              lineStyle: { width: 2, type: "dashed", color: "#66625A" },
              itemStyle: { color: "#66625A" },
              data: result.timeline.map((t) => t.rigidZoningStockIdx),
            },
          ],
    };
  }, [result.timeline, timelineMode]);

  // Tab 1 Chart B: 4 Housing Segments
  const segmentsChartOption = useMemo<echarts.EChartsCoreOption>(() => {
    const labels = result.segments.map((s) => s.label);
    return {
      ...TERMINAL_CHART_BASE,
      legend: {
        top: 0,
        right: 0,
        itemWidth: 12,
        itemHeight: 8,
        textStyle: { fontSize: 10.5, color: "#3F3D39" },
      },
      grid: { top: 38, left: 48, right: 48, bottom: 24, containLabel: true },
      xAxis: {
        type: "category",
        data: labels,
        axisLine: { lineStyle: { color: "#D6D1C7" } },
        axisLabel: { color: "#59554E", fontSize: 10.5 },
      },
      yAxis: [
        {
          type: "value",
          name: "Skor Keterjangkauan",
          nameTextStyle: { color: "#006BA2", fontSize: 10 },
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { color: "#006BA2", fontSize: 11 },
        },
        {
          type: "value",
          name: "Cicilan / Pasokan (%)",
          nameTextStyle: { color: "#59554E", fontSize: 10 },
          splitLine: { show: false },
          axisLabel: { color: "#59554E", fontSize: 11 },
        },
      ],
      series: [
        {
          name: "Skor Keterjangkauan (0–100)",
          type: "bar",
          barMaxWidth: 26,
          itemStyle: { color: "#006BA2" },
          data: result.segments.map((s) => s.affordabilityIdx),
        },
        {
          name: "Beban Cicilan/Sewa (% Pendapatan)",
          type: "bar",
          yAxisIndex: 1,
          barMaxWidth: 22,
          itemStyle: { color: "#E3120B" },
          data: result.segments.map((s) => s.monthlyBurdenPct),
        },
        {
          name: "Pertumbuhan Pasokan (%/thn)",
          type: "line",
          yAxisIndex: 1,
          smooth: true,
          lineStyle: { width: 2.5, color: "#146C43" },
          itemStyle: { color: "#146C43" },
          data: result.segments.map((s) => s.supplyGrowthPct),
        },
      ],
    };
  }, [result.segments]);

  // Tab 2 Chart A: DiPasquale-Wheaton Mortgage Rate Sweep
  const rateSweepOption = useMemo<echarts.EChartsCoreOption>(() => {
    return {
      ...TERMINAL_CHART_BASE,
      legend: {
        top: 0,
        right: 0,
        itemWidth: 12,
        itemHeight: 8,
        textStyle: { fontSize: 10.5, color: "#3F3D39" },
      },
      grid: { top: 38, left: 48, right: 48, bottom: 24, containLabel: true },
      xAxis: {
        type: "category",
        data: rateSweep.map((d) => `${d.mortgageInterestRate.toFixed(1)}%`),
        axisLine: { lineStyle: { color: "#D6D1C7" } },
        axisLabel: { color: "#59554E", fontSize: 11 },
      },
      yAxis: [
        {
          type: "value",
          name: "Indeks Harga (100)",
          nameTextStyle: { color: "#006BA2", fontSize: 10 },
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { color: "#006BA2", fontSize: 11 },
        },
        {
          type: "value",
          name: "Cicilan / Pasokan (%)",
          nameTextStyle: { color: "#E3120B", fontSize: 10 },
          splitLine: { show: false },
          axisLabel: { color: "#E3120B", fontSize: 11 },
        },
      ],
      series: [
        {
          name: "Indeks Harga Rumah Riil",
          type: "line",
          smooth: true,
          lineStyle: { width: 2.5, color: "#006BA2" },
          itemStyle: { color: "#006BA2" },
          data: rateSweep.map((d) => d.realHousePriceIdx),
        },
        {
          name: "Beban Cicilan (% Pendapatan)",
          type: "line",
          yAxisIndex: 1,
          smooth: true,
          lineStyle: { width: 2.5, color: "#E3120B" },
          itemStyle: { color: "#E3120B" },
          data: rateSweep.map((d) => d.mortgageBurdenPct),
        },
        {
          name: "Pertumbuhan Konstruksi Baru (%/thn)",
          type: "bar",
          yAxisIndex: 1,
          barMaxWidth: 16,
          itemStyle: { color: "rgba(20, 108, 67, 0.3)" },
          data: rateSweep.map((d) => d.newSupplyGrowthPct),
        },
      ],
    };
  }, [rateSweep]);

  // Tab 2 Chart B: Zoning Supply Elasticity vs FLPP Demand Subsidy Paradox
  const zoningSweepOption = useMemo<echarts.EChartsCoreOption>(() => {
    return {
      ...TERMINAL_CHART_BASE,
      legend: {
        top: 0,
        right: 0,
        itemWidth: 12,
        itemHeight: 8,
        textStyle: { fontSize: 10.5, color: "#3F3D39" },
      },
      grid: { top: 38, left: 48, right: 48, bottom: 24, containLabel: true },
      xAxis: {
        type: "category",
        data: zoningSweep.map((d) => `${d.zoningSupplyElasticity} pt`),
        axisLine: { lineStyle: { color: "#D6D1C7" } },
        axisLabel: { color: "#59554E", fontSize: 11 },
      },
      yAxis: [
        {
          type: "value",
          name: "Indeks Harga (100)",
          nameTextStyle: { color: "#E3120B", fontSize: 10 },
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { color: "#E3120B", fontSize: 11 },
        },
        {
          type: "value",
          name: "Pasokan Baru (%/thn)",
          nameTextStyle: { color: "#146C43", fontSize: 10 },
          splitLine: { show: false },
          axisLabel: { color: "#146C43", fontSize: 11 },
        },
      ],
      series: [
        {
          name: "Harga dgn FLPP Tinggi (48%)",
          type: "line",
          smooth: true,
          lineStyle: { width: 2.5, color: "#E3120B" },
          itemStyle: { color: "#E3120B" },
          data: zoningSweep.map((d) => d.priceHighSubsidyIdx),
        },
        {
          name: "Harga dgn FLPP Rendah (10%)",
          type: "line",
          smooth: true,
          lineStyle: { width: 2, type: "dashed", color: "#B45309" },
          itemStyle: { color: "#B45309" },
          data: zoningSweep.map((d) => d.priceLowSubsidyIdx),
        },
        {
          name: "Pasokan Baru dgn FLPP Tinggi (%/thn)",
          type: "bar",
          yAxisIndex: 1,
          barMaxWidth: 18,
          itemStyle: { color: "rgba(20, 108, 67, 0.35)" },
          data: zoningSweep.map((d) => d.supplyHighSubsidyPct),
        },
      ],
    };
  }, [zoningSweep]);

  // Tab 2 Chart C: Mortgage Tenor Trade-off
  const tenorSweepOption = useMemo<echarts.EChartsCoreOption>(() => {
    return {
      ...TERMINAL_CHART_BASE,
      legend: {
        top: 0,
        right: 0,
        itemWidth: 12,
        itemHeight: 8,
        textStyle: { fontSize: 10.5, color: "#3F3D39" },
      },
      grid: { top: 38, left: 48, right: 48, bottom: 24, containLabel: true },
      xAxis: {
        type: "category",
        data: tenorSweep.map((d) => `${d.mortgageTenorYears} thn`),
        axisLine: { lineStyle: { color: "#D6D1C7" } },
        axisLabel: { color: "#59554E", fontSize: 11 },
      },
      yAxis: [
        {
          type: "value",
          name: "Cicilan / NPL (%)",
          nameTextStyle: { color: "#006BA2", fontSize: 10 },
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { color: "#006BA2", fontSize: 11 },
        },
        {
          type: "value",
          name: "Total Bunga (% Plafon)",
          nameTextStyle: { color: "#B45309", fontSize: 10 },
          splitLine: { show: false },
          axisLabel: { color: "#B45309", fontSize: 11 },
        },
      ],
      series: [
        {
          name: "Beban Cicilan Bulanan (% Pendapatan)",
          type: "line",
          smooth: true,
          lineStyle: { width: 2.5, color: "#006BA2" },
          itemStyle: { color: "#006BA2" },
          data: tenorSweep.map((d) => d.mortgageBurdenPct),
        },
        {
          name: "Risiko Gagal Bayar KPR (%)",
          type: "line",
          smooth: true,
          lineStyle: { width: 2.2, color: "#E3120B" },
          itemStyle: { color: "#E3120B" },
          data: tenorSweep.map((d) => d.mortgageNplRiskPct),
        },
        {
          name: "Akumulasi Bunga Total (% Pokok Pinjaman)",
          type: "bar",
          yAxisIndex: 1,
          barMaxWidth: 18,
          itemStyle: { color: "rgba(180, 83, 9, 0.28)" },
          data: tenorSweep.map((d) => d.totalInterestPctOfLoan),
        },
      ],
    };
  }, [tenorSweep]);

  // Tab 3 Chart: Indonesia & Global Case Studies
  const globalBenchmarkOption = useMemo<echarts.EChartsCoreOption>(() => {
    const labels = globalBenchmarks.map((b) => b.cs.shortLabel);
    const isPir = globalMode === "pir_burden";
    return {
      ...TERMINAL_CHART_BASE,
      legend: {
        top: 0,
        right: 0,
        itemWidth: 12,
        itemHeight: 8,
        textStyle: { fontSize: 11, color: "#3F3D39" },
      },
      grid: { top: 38, left: 48, right: 48, bottom: 28, containLabel: true },
      xAxis: {
        type: "category",
        data: labels,
        axisLine: { lineStyle: { color: "#D6D1C7" } },
        axisLabel: { color: "#59554E", fontSize: 10.5, interval: 0, rotate: 12 },
      },
      yAxis: isPir
        ? [
            {
              type: "value",
              name: "Rasio Harga (x)",
              nameTextStyle: { color: "#B45309", fontSize: 10 },
              splitLine: { lineStyle: { color: "#EDE9E0" } },
              axisLabel: { color: "#B45309", fontSize: 11 },
            },
            {
              type: "value",
              name: "Cicilan (%)",
              nameTextStyle: { color: "#E3120B", fontSize: 10 },
              splitLine: { show: false },
              axisLabel: { color: "#E3120B", fontSize: 11 },
            },
          ]
        : [
            {
              type: "value",
              name: "Keterjangkauan (0–100)",
              nameTextStyle: { color: "#006BA2", fontSize: 10 },
              splitLine: { lineStyle: { color: "#EDE9E0" } },
              axisLabel: { color: "#006BA2", fontSize: 11 },
            },
            {
              type: "value",
              name: "Pasokan Baru (%/thn)",
              nameTextStyle: { color: "#146C43", fontSize: 10 },
              splitLine: { show: false },
              axisLabel: { color: "#146C43", fontSize: 11 },
            },
          ],
      series: isPir
        ? [
            {
              name: "Rasio Harga-Pendapatan (PIR)",
              type: "bar",
              barMaxWidth: 26,
              itemStyle: { color: "#B45309" },
              data: globalBenchmarks.map((b) => b.sim.priceToIncomeRatio),
            },
            {
              name: "Beban Cicilan KPR (% Pendapatan)",
              type: "bar",
              yAxisIndex: 1,
              barMaxWidth: 26,
              itemStyle: { color: "#E3120B" },
              data: globalBenchmarks.map((b) => b.sim.mortgageBurdenPct),
            },
          ]
        : [
            {
              name: "Indeks Keterjangkauan (0–100)",
              type: "bar",
              barMaxWidth: 26,
              itemStyle: { color: "#006BA2" },
              data: globalBenchmarks.map((b) => b.sim.housingAffordabilityIdx),
            },
            {
              name: "Pertumbuhan Pasokan Baru (%/thn)",
              type: "bar",
              yAxisIndex: 1,
              barMaxWidth: 26,
              itemStyle: { color: "#146C43" },
              data: globalBenchmarks.map((b) => b.sim.newSupplyGrowthPct),
            },
          ],
    };
  }, [globalBenchmarks, globalMode]);

  return (
    <section
      id="housing-mortgage-simulator"
      className="glass-bento p-5 space-y-5 scroll-mt-28"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E6E2DA] pb-3.5">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#59554E]">
            <Home className="h-3.5 w-3.5 text-[#006BA2]" aria-hidden="true" />
            <span>Model DiPasquale–Wheaton</span>
            <span aria-hidden="true">·</span>
            <span>KPR FLPP &amp; LTV Makroprudensial</span>
            <span aria-hidden="true">·</span>
            <span>Elastisitas Zonasi &amp; TOD</span>
          </div>
          <h2 className="mt-1 font-serif text-xl font-bold leading-snug text-[#121212]">
            Simulator Pasar Perumahan, KPR &amp; Keterjangkauan Hunian
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[#59554E] max-w-4xl">
            Uji bagaimana suku bunga KPR, subsidi FLPP/Tapera, batas LTV, elastisitas zonasi lahan, hunian berbasis transit (TOD), serta pangsa rusunawa publik menentukan rasio harga terhadap pendapatan, beban cicilan, dan kecepatan pengikisan backlog perumahan.
          </p>
        </div>

        <button
          type="button"
          onClick={handleReset}
          className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-[#D6D1C7] bg-white px-3 py-1.5 text-xs font-semibold text-[#121212] transition-colors duration-150 hover:border-[#006BA2] hover:text-[#006BA2]"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Reset Basis Jabodetabek
        </button>
      </div>

      {/* Case Selector Strip */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="mr-1 text-[11px] font-semibold text-[#59554E]">
          Kota &amp; Kebijakan Hunian:
        </span>
        {HOUSING_CASE_STUDIES.map((cs) => {
          const active = cs.id === activeCase.id;
          return (
            <button
              key={cs.id}
              type="button"
              onClick={() => handleSelectCase(cs.id)}
              className={`min-h-[32px] whitespace-nowrap shrink-0 rounded px-2.5 py-1 text-xs font-medium transition-colors duration-150 ${
                active
                  ? "bg-[#121212] text-white"
                  : "border border-[#D6D1C7] bg-white text-[#3F3D39] hover:border-[#006BA2] hover:text-[#006BA2]"
              }`}
            >
              {cs.shortLabel}
            </button>
          );
        })}
      </div>

      {statusNotice && (
        <div
          className={`rounded-md border px-3.5 py-2 text-xs ${
            statusNotice.tone === "warn"
              ? "border-[#B45309]/40 bg-[#FFFBEB] text-[#92400E]"
              : "border-[#D6D1C7] bg-[#FAF8F5] text-[#3F3D39]"
          }`}
        >
          {statusNotice.text}
        </div>
      )}

      {/* 4 Primary KPI Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          title="Rasio Harga-Pendapatan (PIR)"
          value={`${result.priceToIncomeRatio.toFixed(1)}x Gaji Thn`}
          deltaText={`Indeks Harga Riil: ${result.realHousePriceIdx.toFixed(0)}`}
          deltaTone={
            result.priceToIncomeRatio <= 5.4
              ? "positive"
              : result.priceToIncomeRatio <= 6.8
              ? "warning"
              : "negative"
          }
          meta={[
            `Keterjangkauan ${result.housingAffordabilityIdx.toFixed(0)}/100`,
            `Zonasi ${params.zoningSupplyElasticity} pt`,
          ]}
        />
        <KpiCard
          title="Beban Cicilan KPR (% Gaji)"
          value={`${result.mortgageBurdenPct.toFixed(1)}%`}
          deltaText={`Bunga Efektif: ${result.effectiveMortgageRatePct.toFixed(1)}%`}
          deltaTone={
            result.mortgageBurdenPct <= 30.0
              ? "positive"
              : result.mortgageBurdenPct <= 36.5
              ? "warning"
              : "negative"
          }
          meta={[
            `Tenor ${params.mortgageTenorYears} thn`,
            `NPL KPR ${result.mortgageNplRiskPct.toFixed(1)}%`,
          ]}
        />
        <KpiCard
          title="Pengurangan Backlog Hunian"
          value={`${result.backlogReductionRatePct.toFixed(1)}% / thn`}
          deltaText={`Pasokan Unit Baru: +${result.newSupplyGrowthPct.toFixed(1)}%/thn`}
          deltaTone={
            result.backlogReductionRatePct >= 6.5
              ? "positive"
              : result.backlogReductionRatePct >= 4.5
              ? "warning"
              : "negative"
          }
          meta={[
            `TOD ${params.todTransitConnectivity} pt`,
            `Rusunawa ${params.publicRentalShare}%`,
          ]}
        />
        <KpiCard
          title="Status Pasar Perumahan"
          value={
            result.housingMarketStatus === "Pasar Terjangkau & Backlog Menyusut"
              ? "Terjangkau & Tumbuh"
              : result.housingMarketStatus === "Keseimbangan Transisi Terkendali"
              ? "Transisi Terkendali"
              : result.housingMarketStatus ===
                "Inflasi Harga & Ketimpangan Keterjangkauan"
              ? "Inflasi Harga Lahan"
              : "Krisis Backlog & Cicilan"
          }
          deltaText={result.housingMarketStatus}
          deltaTone={statusTone(result.housingMarketStatus)}
          meta={[
            `LTV ${params.ltvCapPct}%`,
            `FLPP ${params.flppSubsidyAllocation}%`,
          ]}
        />
      </div>

      {/* Main Two-Zone Educational Sandbox */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
        {/* LEFT CONTROL DECK */}
        <div className="space-y-4 lg:col-span-5">
          {/* Quick Presets */}
          <div className="rounded-lg border border-[#D6D1C7] bg-[#FAF8F5] p-3.5 space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#121212]">
              <Sliders className="h-3.5 w-3.5 text-[#006BA2]" aria-hidden="true" />
              Prasetel Kebijakan Perumahan &amp; KPR
            </div>
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {HOUSING_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  title={preset.description}
                  onClick={() => handleApplyPreset(preset.id)}
                  className="rounded border border-[#D6D1C7] bg-white px-2.5 py-2 text-left text-[11px] font-medium text-[#121212] transition-colors duration-150 hover:border-[#006BA2] hover:text-[#006BA2]"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {/* Group 1: Pembiayaan KPR & Permintaan */}
          <div className="rounded-lg border border-[#D6D1C7] bg-white p-4 space-y-3">
            <div className="border-b border-[#EDE9E0] pb-2 text-xs font-semibold text-[#121212]">
              Pembiayaan KPR, LTV &amp; Subsidi Permintaan
            </div>
            {CREDIT_DEMAND_SLIDERS.map((s) => (
              <div key={s.key} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <label
                    htmlFor={`housing-${s.key}`}
                    className="font-medium text-[#121212]"
                  >
                    {s.label}
                  </label>
                  <span className="font-mono-tabular shrink-0 font-bold text-[#006BA2]">
                    {params[s.key]} {s.unit}
                  </span>
                </div>
                <input
                  id={`housing-${s.key}`}
                  type="range"
                  min={s.min}
                  max={s.max}
                  step={s.step}
                  value={params[s.key]}
                  onChange={(e) =>
                    setParams((prev) => ({
                      ...prev,
                      [s.key]: Number(e.target.value),
                    }))
                  }
                  className="w-full accent-[#006BA2] cursor-pointer"
                />
                <p className="text-[10.5px] leading-snug text-[#59554E]">
                  {s.hint}
                </p>
              </div>
            ))}
          </div>

          {/* Group 2: Pasokan Lahan, TOD & Spekulasi */}
          <div className="rounded-lg border border-[#D6D1C7] bg-white p-4 space-y-3">
            <div className="border-b border-[#EDE9E0] pb-2 text-xs font-semibold text-[#121212]">
              Elastisitas Zonasi, TOD &amp; Hunian Publik
            </div>
            {SUPPLY_ZONING_SLIDERS.map((s) => (
              <div key={s.key} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <label
                    htmlFor={`housing-${s.key}`}
                    className="font-medium text-[#121212]"
                  >
                    {s.label}
                  </label>
                  <span className="font-mono-tabular shrink-0 font-bold text-[#146C43]">
                    {params[s.key]} {s.unit}
                  </span>
                </div>
                <input
                  id={`housing-${s.key}`}
                  type="range"
                  min={s.min}
                  max={s.max}
                  step={s.step}
                  value={params[s.key]}
                  onChange={(e) =>
                    setParams((prev) => ({
                      ...prev,
                      [s.key]: Number(e.target.value),
                    }))
                  }
                  className="w-full accent-[#146C43] cursor-pointer"
                />
                <p className="text-[10.5px] leading-snug text-[#59554E]">
                  {s.hint}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* RIGHT VISUAL STAGE */}
        <div className="space-y-4 lg:col-span-7">
          {/* Tab Switcher */}
          <div
            role="tablist"
            aria-label="Tab analisis simulator pasar perumahan dan KPR"
            className="flex items-center gap-1 overflow-x-auto rounded-md border border-[#D6D1C7] bg-[#FAF8F5] p-1"
          >
            {[
              { id: "dynamics" as const, label: "Dinamika 12 Thn & Segmen", icon: Home },
              { id: "sensitivity" as const, label: "Sensitivitas", icon: TrendingUp },
              { id: "cases" as const, label: "Kasus RI & Global", icon: Globe },
              { id: "scenarios" as const, label: `Tersimpan (${savedScenarios.length})`, icon: Bookmark },
            ].map((t) => {
              const Icon = t.icon;
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(t.id)}
                  className={`inline-flex min-h-[34px] items-center gap-1.5 whitespace-nowrap shrink-0 rounded px-3 py-1.5 text-xs font-medium transition-colors duration-150 ${
                    active
                      ? "bg-[#121212] text-white"
                      : "text-[#3F3D39] hover:bg-white hover:text-[#121212]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  {t.label}
                </button>
              );
            })}
          </div>

          {/* Policy Diagnosis Strip */}
          <div className="rounded-lg border border-[#D6D1C7] bg-white px-4 py-3 space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-[#59554E]">
                Diagnosis Pasar Perumahan ({activeCase.shortLabel})
              </span>
              <span
                className="font-mono-tabular font-bold"
                style={{ color: statusColor(result.housingMarketStatus) }}
              >
                {result.housingMarketStatus}
              </span>
            </div>
            <p className="text-xs leading-relaxed text-[#2C2A27]">
              {result.policySummary}
            </p>
          </div>

          {/* TAB 1: 12-YEAR DYNAMICS & 4 HOUSING SEGMENTS */}
          {activeTab === "dynamics" && (
            <div className="space-y-4">
              <ChartContainer
                title="Dinamika 12 Tahun — Harga Rumah Riil, Stok Hunian & Pengikisan Backlog"
                subtitle="Membandingkan reformasi zonasi & TOD aktif melawan jalur status quo zonasi kaku"
                option={timelineChartOption}
                height={265}
                rightSlot={
                  <div className="flex items-center gap-1 rounded border border-[#D6D1C7] bg-[#FAF8F5] p-0.5">
                    <button
                      type="button"
                      onClick={() => setTimelineMode("price_backlog")}
                      className={`whitespace-nowrap shrink-0 rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                        timelineMode === "price_backlog"
                          ? "bg-[#121212] text-white"
                          : "text-[#3F3D39] hover:text-[#121212]"
                      }`}
                    >
                      Harga &amp; Backlog
                    </button>
                    <button
                      type="button"
                      onClick={() => setTimelineMode("stock_growth")}
                      className={`whitespace-nowrap shrink-0 rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                        timelineMode === "stock_growth"
                          ? "bg-[#121212] text-white"
                          : "text-[#3F3D39] hover:text-[#121212]"
                      }`}
                    >
                      Stok Hunian
                    </button>
                  </div>
                }
              />

              <ChartContainer
                title="Keterjangkauan, Beban Cicilan & Pasokan Lintas 4 Segmen Hunian"
                subtitle="Menyoroti peran rusunawa publik & hunian TOD dalam melindungi kelompok pekerja kota"
                option={segmentsChartOption}
                height={260}
              />

              {/* 4-Segment Housing Breakdown Table */}
              <div className="overflow-x-auto rounded-lg border border-[#D6D1C7] bg-white">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E6E2DA] bg-[#FAF8F5] text-[11px] font-semibold text-[#59554E]">
                    <tr>
                      <th className="px-3 py-2">Segmen Hunian</th>
                      <th className="px-3 py-2 text-right">Keterjangkauan</th>
                      <th className="px-3 py-2 text-right">Cicilan/Sewa</th>
                      <th className="px-3 py-2 text-right">Pasokan Baru</th>
                      <th className="px-3 py-2">Dinamika Pasar</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EDE9E0]">
                    {result.segments.map((seg) => (
                      <tr key={seg.segmentId} className="hover:bg-[#FAF8F5]/70">
                        <td className="px-3 py-2">
                          <div className="font-semibold text-[#121212]">
                            {seg.label}
                          </div>
                          <div className="text-[11px] text-[#59554E]">
                            {seg.description}
                          </div>
                        </td>
                        <td className="font-mono-tabular px-3 py-2 text-right font-semibold text-[#006BA2]">
                          {seg.affordabilityIdx.toFixed(0)}/100
                        </td>
                        <td className="font-mono-tabular px-3 py-2 text-right font-bold text-[#E3120B]">
                          {seg.monthlyBurdenPct.toFixed(1)}%
                        </td>
                        <td className="font-mono-tabular px-3 py-2 text-right font-semibold text-[#146C43]">
                          +{seg.supplyGrowthPct.toFixed(1)}%
                        </td>
                        <td className="px-3 py-2 text-[11px] text-[#3F3D39]">
                          {seg.structuralNote}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 2: SENSITIVITY SWEEPS */}
          {activeTab === "sensitivity" && (
            <div className="space-y-4">
              <ChartContainer
                title="Sensitivitas 1 — Kurva DiPasquale–Wheaton: Suku Bunga KPR (3%–14%)"
                subtitle="Kenaikan bunga KPR menekan harga aset riil, namun mendongkrak cicilan bulanan & memangkas konstruksi baru"
                option={rateSweepOption}
                height={255}
              />

              <ChartContainer
                title="Sensitivitas 2 — Paradoks Subsidi FLPP vs Elastisitas Zonasi (15–95 poin)"
                subtitle="Subsidi permintaan pada zonasi kaku mengerek harga rumah tinggi; membuka pasokan lahan membalikkan lonjakan harga menjadi unit fisik"
                option={zoningSweepOption}
                height={245}
              />

              <ChartContainer
                title="Sensitivitas 3 — Tenor KPR (10–35 Tahun): Cicilan vs Akumulasi Bunga"
                subtitle="Memperpanjang tenor meringankan beban cicilan bulanan, tetapi melipatgandakan total bunga & durasi risiko NPL"
                option={tenorSweepOption}
                height={245}
              />
            </div>
          )}

          {/* TAB 3: INDONESIA & GLOBAL CASE STUDIES */}
          {activeTab === "cases" && (
            <div className="space-y-4">
              <ChartContainer
                title="Perbandingan Lintas Kota — Jabodetabek & TOD RI vs Singapura, Wina, Tokyo & AS"
                subtitle="Bandingkan rasio harga-pendapatan (PIR), beban cicilan bulanan, indeks keterjangkauan, dan pasokan hunian baru"
                option={globalBenchmarkOption}
                height={265}
                rightSlot={
                  <div className="flex items-center gap-1 rounded border border-[#D6D1C7] bg-[#FAF8F5] p-0.5">
                    <button
                      type="button"
                      onClick={() => setGlobalMode("pir_burden")}
                      className={`whitespace-nowrap shrink-0 rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                        globalMode === "pir_burden"
                          ? "bg-[#121212] text-white"
                          : "text-[#3F3D39] hover:text-[#121212]"
                      }`}
                    >
                      PIR vs Cicilan
                    </button>
                    <button
                      type="button"
                      onClick={() => setGlobalMode("supply_affordability")}
                      className={`whitespace-nowrap shrink-0 rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                        globalMode === "supply_affordability"
                          ? "bg-[#121212] text-white"
                          : "text-[#3F3D39] hover:text-[#121212]"
                      }`}
                    >
                      Keterjangkauan vs Pasokan
                    </button>
                  </div>
                }
              />

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {globalBenchmarks.map(({ cs, sim }) => (
                  <div
                    key={cs.id}
                    className={`rounded-lg border p-3.5 space-y-2 transition-colors ${
                      cs.id === activeCase.id
                        ? "border-[#006BA2] bg-[#F6FAFD]"
                        : "border-[#D6D1C7] bg-white"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#59554E]">
                          <span>{cs.categoryTag}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-tabular">{cs.period}</span>
                        </div>
                        <h4 className="mt-0.5 font-serif text-sm font-bold text-[#121212]">
                          {cs.episode}
                        </h4>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleLoadCase(cs)}
                        className="shrink-0 whitespace-nowrap rounded border border-[#D6D1C7] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#121212] hover:border-[#006BA2] hover:text-[#006BA2]"
                      >
                        Muat ke Sandbox
                      </button>
                    </div>

                    <p className="text-xs leading-relaxed text-[#3F3D39]">
                      {cs.contextSummary}
                    </p>
                    <div className="border-t border-[#EDE9E0] pt-1.5 text-[11px] leading-relaxed text-[#59554E]">
                      <strong className="text-[#121212]">Pelajaran Struktural:</strong>{" "}
                      {cs.structuralLesson}
                    </div>
                    <div className="font-mono-tabular flex flex-wrap items-center gap-3 border-t border-[#EDE9E0] pt-2 text-[11px] text-[#3F3D39]">
                      <span>PIR: {sim.priceToIncomeRatio.toFixed(1)}x</span>
                      <span>Cicilan: {sim.mortgageBurdenPct.toFixed(1)}%</span>
                      <span>Pasokan: +{sim.newSupplyGrowthPct.toFixed(1)}%</span>
                      <span>Skor: {sim.housingAffordabilityIdx.toFixed(0)}/100</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 4: SAVED SCENARIOS */}
          {activeTab === "scenarios" && (
            <div className="space-y-4">
              <div className="rounded-lg border border-[#D6D1C7] bg-[#FAF8F5] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-serif text-sm font-bold text-[#121212]">
                      Simpan Skenario Pasar Perumahan &amp; KPR (Maks. 6 Slot)
                    </h3>
                    <p className="text-[11px] text-[#59554E]">
                      Simpan kombinasi bunga KPR, subsidi FLPP, zonasi TOD, dan rusunawa publik di browser lokal.
                    </p>
                  </div>
                  {savedScenarios.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setSavedScenarios(clearHousingScenarios());
                        setStatusNotice({
                          text: "Semua skenario perumahan tersimpan telah dihapus.",
                          tone: "info",
                        });
                      }}
                      className="inline-flex items-center gap-1 whitespace-nowrap rounded border border-[#D6D1C7] bg-white px-2.5 py-1 text-[11px] font-medium text-[#B91C1C] hover:border-[#B91C1C]"
                    >
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                      Hapus Semua
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={scenarioName}
                    onChange={(e) => setScenarioName(e.target.value)}
                    placeholder="Contoh: TOD 85 pt + Rusunawa 48% + KPR 5.5%"
                    className="min-w-[220px] flex-1 rounded border border-[#D6D1C7] bg-white px-3 py-1.5 text-xs text-[#121212] focus:border-[#006BA2] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleSaveScenario}
                    className="btn-red-gradient inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded px-3.5 py-1.5 text-xs font-semibold"
                  >
                    <Save className="h-3.5 w-3.5" aria-hidden="true" />
                    Simpan Skenario
                  </button>
                </div>
              </div>

              {savedScenarios.length === 0 ? (
                <div className="rounded-lg border border-[#D6D1C7] bg-white p-6 text-center text-xs text-[#59554E]">
                  Belum ada skenario pasar perumahan &amp; KPR tersimpan. Sesuaikan slider di kiri lalu simpan skenario Anda di sini.
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                    {savedScenarios.map((sc) => (
                      <div
                        key={sc.id}
                        className="rounded-lg border border-[#D6D1C7] bg-white p-3 space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-[11px] text-[#59554E]">
                              {sc.caseLabel} · {sc.housingMarketStatus}
                            </div>
                            <div className="font-serif text-sm font-bold text-[#121212]">
                              {sc.name}
                            </div>
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleLoadScenario(sc)}
                              className="rounded border border-[#D6D1C7] bg-[#FAF8F5] px-2 py-1 text-[11px] font-semibold text-[#006BA2] hover:border-[#006BA2]"
                            >
                              Muat
                            </button>
                            <button
                              type="button"
                              aria-label={`Hapus ${sc.name}`}
                              onClick={() =>
                                setSavedScenarios(deleteHousingScenario(sc.id))
                              }
                              className="rounded border border-[#D6D1C7] bg-white p-1 text-[#59554E] hover:border-[#B91C1C] hover:text-[#B91C1C]"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>

                        <div className="font-mono-tabular flex flex-wrap items-center gap-3 text-[11px] text-[#3F3D39]">
                          <span>PIR: {sc.priceToIncomeRatio.toFixed(1)}x</span>
                          <span>Cicilan: {sc.mortgageBurdenPct.toFixed(1)}%</span>
                          <span>Backlog: -{sc.backlogReductionRatePct.toFixed(1)}%/thn</span>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Comparison Table */}
                  <div className="overflow-x-auto rounded-lg border border-[#D6D1C7] bg-white">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-[#E6E2DA] bg-[#FAF8F5] text-[11px] font-semibold text-[#59554E]">
                        <tr>
                          <th className="px-3 py-2">Nama Skenario</th>
                          <th className="px-3 py-2 text-right">PIR</th>
                          <th className="px-3 py-2 text-right">Cicilan KPR</th>
                          <th className="px-3 py-2 text-right">Backlog Terkikis</th>
                          <th className="px-3 py-2 text-right">Keterjangkauan</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EDE9E0]">
                        {savedScenarios.map((sc) => (
                          <tr key={`tbl-${sc.id}`}>
                            <td className="px-3 py-2 font-semibold text-[#121212]">
                              {sc.name}
                            </td>
                            <td className="font-mono-tabular px-3 py-2 text-right font-semibold text-[#B45309]">
                              {sc.priceToIncomeRatio.toFixed(1)}x
                            </td>
                            <td className="font-mono-tabular px-3 py-2 text-right text-[#E3120B]">
                              {sc.mortgageBurdenPct.toFixed(1)}%
                            </td>
                            <td className="font-mono-tabular px-3 py-2 text-right font-semibold text-[#146C43]">
                              {sc.backlogReductionRatePct.toFixed(1)}%/thn
                            </td>
                            <td className="font-mono-tabular px-3 py-2 text-right font-bold">
                              {sc.housingAffordabilityIdx.toFixed(0)}/100
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
