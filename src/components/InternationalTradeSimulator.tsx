import { useMemo, useState } from "react";
import * as echarts from "echarts";
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Globe2,
  RotateCcw,
  Save,
  Scale,
  Ship,
  Trash2,
} from "lucide-react";
import { ChartContainer, TERMINAL_CHART_BASE } from "./ChartContainer";
import { KpiCard } from "./UiPrimitives";
import {
  ASEAN_GLOBAL_BENCHMARKS,
  EconomyScale,
  RICARDIAN_COMMODITY_PAIRS,
  RICARDIAN_PARTNERS,
  SavedTradeScenario,
  TRADE_POLICY_PRESETS,
  TradeInstrument,
  TradePolicyParams,
  clearTradeScenarios,
  computeRicardianModel,
  computeTradePolicyOutcome,
  deleteTradeScenario,
  loadSavedTradeScenarios,
  saveTradeScenario,
} from "../engines/internationalTradeEngine";

type SimulatorTab = "tariff" | "ricardian" | "benchmark";
type BenchmarkMetric = "avgTariffPct" | "tradeOpennessPct" | "ntmIndex";

function makePolygonSeries(
  name: string,
  points: Array<[number, number]>,
  fillColor: string,
  strokeColor: string,
  labelText?: string
): echarts.EChartsCoreOption {
  const valid = points.length >= 3;
  const cx = valid ? points.reduce((s, p) => s + p[0], 0) / points.length : 0;
  const cy = valid ? points.reduce((s, p) => s + p[1], 0) / points.length : 0;

  return {
    name,
    type: "custom",
    silent: true,
    z: 2,
    renderItem: (_params: any, api: any) => {
      if (!valid) return null;
      const coords = points.map((pt) => api.coord(pt));
      const children: any[] = [
        {
          type: "polygon",
          shape: { points: coords },
          style: {
            fill: fillColor,
            stroke: strokeColor,
            lineWidth: 1,
          },
        },
      ];
      if (labelText) {
        const center = api.coord([cx, cy]);
        children.push({
          type: "text",
          style: {
            x: center[0],
            y: center[1],
            text: labelText,
            fill: strokeColor,
            font: "600 10px 'IBM Plex Mono', monospace",
            textAlign: "center",
            textVerticalAlign: "middle",
          },
        });
      }
      return { type: "group", children };
    },
    data: valid ? [[0, 0]] : [],
  };
}

function fmtSigned(n: number, suffix = ""): string {
  const sign = n > 0 ? "+" : "";
  return `${sign}${n.toFixed(1)}${suffix}`;
}

export function InternationalTradeSimulator() {
  const defaultPreset = TRADE_POLICY_PRESETS[0];
  const [activeTab, setActiveTab] = useState<SimulatorTab>("tariff");
  const [selectedPresetId, setSelectedPresetId] = useState<string>(defaultPreset.id);
  const [params, setParams] = useState<TradePolicyParams>({ ...defaultPreset.params });
  const [showFormulas, setShowFormulas] = useState<boolean>(false);

  // Ricardian state
  const [partnerCode, setPartnerCode] = useState<string>(RICARDIAN_PARTNERS[0].code);
  const [pairId, setPairId] = useState<string>(RICARDIAN_COMMODITY_PAIRS[0].id);
  const [worldRelPriceOverride, setWorldRelPriceOverride] = useState<number | undefined>(undefined);
  const [idnLaborShareA, setIdnLaborShareA] = useState<number>(1.0);

  // Benchmark & saved scenarios state
  const [benchmarkMetric, setBenchmarkMetric] = useState<BenchmarkMetric>("avgTariffPct");
  const [savedScenarios, setSavedScenarios] = useState<SavedTradeScenario[]>(() =>
    loadSavedTradeScenarios()
  );
  const [scenarioName, setScenarioName] = useState<string>("");
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const activePreset =
    TRADE_POLICY_PRESETS.find((p) => p.id === selectedPresetId) ?? defaultPreset;

  const outcome = useMemo(() => computeTradePolicyOutcome(params), [params]);

  const ricardianPair =
    RICARDIAN_COMMODITY_PAIRS.find((c) => c.id === pairId) ?? RICARDIAN_COMMODITY_PAIRS[0];
  const ricardianPartner =
    RICARDIAN_PARTNERS.find((p) => p.code === partnerCode) ?? RICARDIAN_PARTNERS[0];
  const ricardian = useMemo(
    () => computeRicardianModel(partnerCode, pairId, worldRelPriceOverride, idnLaborShareA),
    [partnerCode, pairId, worldRelPriceOverride, idnLaborShareA]
  );

  const applyPreset = (presetId: string, jumpToTariff = false) => {
    const preset = TRADE_POLICY_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setSelectedPresetId(preset.id);
    setParams({ ...preset.params });
    if (jumpToTariff) setActiveTab("tariff");
    setStatusNotice(`Preset "${preset.shortLabel}" dimuat.`);
  };

  const handleInstrumentChange = (instrument: TradeInstrument) => {
    setParams((prev) => {
      if (instrument === "kuota") {
        // Align quota near current import level for intuitive apples-to-apples comparison
        const alignedQuota = Math.max(
          0,
          Math.min(Math.round(outcome.freeTradeImports), Math.round(outcome.imports || outcome.freeTradeImports * 0.6))
        );
        return { ...prev, instrument, quota: alignedQuota };
      }
      return { ...prev, instrument };
    });
  };

  const handleScaleChange = (scale: EconomyScale) => {
    setParams((prev) => ({ ...prev, scale }));
  };

  const handleResetCurrent = () => {
    setParams({ ...activePreset.params });
    setStatusNotice("Parameter dikembalikan ke nilai awal preset.");
  };

  const handleSaveScenario = () => {
    const label = scenarioName.trim() || `${activePreset.shortLabel} (${outcome.instrument})`;
    const next = saveTradeScenario(label, params, outcome);
    setSavedScenarios(next);
    setScenarioName("");
    setStatusNotice(`Skenario "${label}" tersimpan di browser.`);
  };

  const handleLoadScenario = (scenario: SavedTradeScenario) => {
    setParams({ ...scenario.params });
    setActiveTab("tariff");
    setStatusNotice(`Skenario "${scenario.name}" dimuat ke panggung grafik.`);
  };

  const handleDeleteScenario = (id: string) => {
    setSavedScenarios(deleteTradeScenario(id));
  };

  const handleClearScenarios = () => {
    setSavedScenarios(clearTradeScenarios());
    setStatusNotice("Semua skenario tersimpan telah dihapus.");
  };

  // Max sliders based on current demand/supply geometry
  const maxTariffSlider = Math.max(
    10,
    Math.ceil(outcome.autarkyPrice - outcome.freeTradeWorldPrice + 6)
  );
  const maxQuotaSlider = Math.max(10, Math.ceil(outcome.freeTradeImports));
  const maxSubsidySlider = Math.max(
    10,
    Math.ceil((outcome.freeTradeImports / Math.max(0.1, params.supplySlope)) * 0.9)
  );

  // Build ECharts option for Tab 1: Partial Equilibrium Supply & Demand with Shaded Welfare Regions
  const tradeChartOption = useMemo<echarts.EChartsCoreOption>(() => {
    const pMax = Math.ceil(Math.max(params.demandIntercept / params.demandSlope, outcome.autarkyPrice * 1.45) / 10) * 10;
    const qMax = Math.ceil(Math.max(params.demandIntercept, outcome.freeTradeDemand * 1.18) / 10) * 10;
    const pSupplyStart = Math.max(0, -params.supplyIntercept / params.supplySlope);

    const demandLine: Array<[number, number]> = [
      [0, params.demandIntercept / params.demandSlope],
      [Math.min(qMax, params.demandIntercept), Math.max(0, (params.demandIntercept - Math.min(qMax, params.demandIntercept)) / params.demandSlope)],
    ];

    const supplyLine: Array<[number, number]> = [
      [Math.max(0, params.supplyIntercept), pSupplyStart],
      [
        Math.min(qMax, params.supplyIntercept + params.supplySlope * pMax),
        Math.min(pMax, (Math.min(qMax, params.supplyIntercept + params.supplySlope * pMax) - params.supplyIntercept) / params.supplySlope),
      ],
    ];

    const pw0 = outcome.freeTradeWorldPrice;
    const pwEff = outcome.effectiveWorldPrice;
    const pd = outcome.consumerPrice;
    const pp = outcome.producerPrice;
    const qs0 = outcome.freeTradeSupply;
    const qd0 = outcome.freeTradeDemand;
    const qs1 = outcome.domesticSupply;
    const qd1 = outcome.domesticDemand;

    const customPolygons: any[] = [];

    if (params.instrument === "subsidi") {
      // Producer surplus gain trapezoid (between pw0 and pp, from 0 to qs0..qs1)
      if (pp > pw0 + 0.05) {
        customPolygons.push(
          makePolygonSeries(
            "Surplus Produsen (+)",
            [
              [0, pw0],
              [qs0, pw0],
              [qs1, pp],
              [0, pp],
            ],
            "rgba(20, 108, 67, 0.22)",
            "#146C43",
            "ΔPS"
          )
        );
      }
      // Production DWL triangle
      if (outcome.dwlProduction > 0.05) {
        customPolygons.push(
          makePolygonSeries(
            "DWL Produksi",
            [
              [qs0, pw0],
              [qs1, pw0],
              [qs1, pp],
            ],
            "rgba(227, 18, 11, 0.28)",
            "#E3120B",
            "DWL"
          )
        );
      }
    } else {
      // Producer surplus gain trapezoid
      if (pd > pw0 + 0.05) {
        customPolygons.push(
          makePolygonSeries(
            "Surplus Produsen (+)",
            [
              [0, pw0],
              [qs0, pw0],
              [qs1, pd],
              [0, pd],
            ],
            "rgba(20, 108, 67, 0.22)",
            "#146C43",
            pd - pw0 > 5 ? "ΔPS" : undefined
          )
        );
      }

      // Tariff Revenue or Quota Rent rectangle (domestic portion)
      if (outcome.imports > 0.05 && pd > pw0 + 0.05) {
        customPolygons.push(
          makePolygonSeries(
            params.instrument === "tarif" ? "Penerimaan Tarif" : "Rente Kuota",
            [
              [qs1, pw0],
              [qd1, pw0],
              [qd1, pd],
              [qs1, pd],
            ],
            "rgba(180, 83, 9, 0.22)",
            "#B45309",
            params.instrument === "tarif" ? "Kas" : "Rente"
          )
        );
      }

      // Terms of Trade gain (large country only: below pw0 down to pwEff)
      if (params.scale === "besar" && outcome.termsOfTradeGain > 0.05 && outcome.imports > 0.05) {
        customPolygons.push(
          makePolygonSeries(
            "Terms of Trade (+)",
            [
              [qs1, pwEff],
              [qd1, pwEff],
              [qd1, pw0],
              [qs1, pw0],
            ],
            "rgba(0, 107, 162, 0.22)",
            "#006BA2",
            "ToT"
          )
        );
      }

      // Production DWL triangle
      if (outcome.dwlProduction > 0.05) {
        customPolygons.push(
          makePolygonSeries(
            "DWL Produksi",
            [
              [qs0, pw0],
              [qs1, pw0],
              [qs1, pd],
            ],
            "rgba(227, 18, 11, 0.28)",
            "#E3120B",
            outcome.dwlProduction > 15 ? "DWL" : undefined
          )
        );
      }

      // Consumption DWL triangle
      if (outcome.dwlConsumption > 0.05) {
        customPolygons.push(
          makePolygonSeries(
            "DWL Konsumsi",
            [
              [qd1, pw0],
              [qd0, pw0],
              [qd1, pd],
            ],
            "rgba(227, 18, 11, 0.28)",
            "#E3120B",
            outcome.dwlConsumption > 15 ? "DWL" : undefined
          )
        );
      }
    }

    const markLines: any[] = [
      {
        yAxis: pw0,
        name: "Harga Dunia",
        lineStyle: { color: "#006BA2", width: 1.5, type: "dashed" },
        label: {
          formatter: `Pw ${pw0.toFixed(1)}`,
          position: "insideEndTop",
          color: "#006BA2",
          fontSize: 10,
          fontFamily: "IBM Plex Mono, monospace",
        },
      },
    ];

    if (params.instrument !== "subsidi" && Math.abs(pd - pw0) > 0.2) {
      markLines.push({
        yAxis: pd,
        name: "Harga Domestik",
        lineStyle: { color: "#E3120B", width: 1.5, type: "solid" },
        label: {
          formatter: `Pd ${pd.toFixed(1)}`,
          position: "insideEndTop",
          color: "#E3120B",
          fontSize: 10,
          fontFamily: "IBM Plex Mono, monospace",
        },
      });
    }

    if (params.scale === "besar" && Math.abs(pwEff - pw0) > 0.2) {
      markLines.push({
        yAxis: pwEff,
        name: "Harga Dunia Baru",
        lineStyle: { color: "#006BA2", width: 1.5, type: "dotted" },
        label: {
          formatter: `Pw* ${pwEff.toFixed(1)}`,
          position: "insideEndBottom",
          color: "#006BA2",
          fontSize: 10,
          fontFamily: "IBM Plex Mono, monospace",
        },
      });
    }

    return {
      ...TERMINAL_CHART_BASE,
      legend: { show: false },
      grid: { top: 28, left: 52, right: 24, bottom: 44, containLabel: true },
      tooltip: {
        trigger: "item",
        backgroundColor: "#FFFFFF",
        borderColor: "#121212",
        borderWidth: 1,
        textStyle: { color: "#121212", fontSize: 11 },
        formatter: (info: any) => {
          if (info.seriesType === "scatter" && Array.isArray(info.value)) {
            return `<strong>${info.name}</strong><br/>Kuantitas: ${info.value[0].toFixed(1)} unit<br/>Harga: ${info.value[1].toFixed(1)}`;
          }
          return `${info.seriesName}`;
        },
      },
      xAxis: {
        type: "value",
        name: "Kuantitas (unit)",
        nameLocation: "middle",
        nameGap: 26,
        min: 0,
        max: qMax,
        axisLabel: { fontSize: 10, color: "#59554E" },
        splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
      },
      yAxis: {
        type: "value",
        name: activePreset.unitLabel,
        min: 0,
        max: Math.ceil(Math.max(pMax, outcome.autarkyPrice * 1.4)),
        axisLabel: { fontSize: 10, color: "#59554E" },
        splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
      },
      series: [
        ...customPolygons,
        {
          name: "Permintaan Domestik (D)",
          type: "line",
          showSymbol: false,
          data: demandLine,
          z: 5,
          lineStyle: { color: "#006BA2", width: 2.5 },
          markLine: { silent: true, symbol: "none", data: markLines },
        },
        {
          name: "Penawaran Domestik (S)",
          type: "line",
          showSymbol: false,
          data: supplyLine,
          z: 5,
          lineStyle: { color: "#146C43", width: 2.5 },
        },
        {
          name: "Ekuilibrium Autarki",
          type: "scatter",
          symbolSize: 8,
          z: 7,
          itemStyle: { color: "#59554E", borderColor: "#FFFFFF", borderWidth: 1.5 },
          data: [[outcome.autarkyQuantity, outcome.autarkyPrice]],
        },
        {
          name: "Produksi Domestik (Qs)",
          type: "scatter",
          symbolSize: 9,
          z: 8,
          itemStyle: { color: "#146C43", borderColor: "#FFFFFF", borderWidth: 1.5 },
          data: [[qs1, pp]],
        },
        {
          name: "Konsumsi Domestik (Qd)",
          type: "scatter",
          symbolSize: 9,
          z: 8,
          itemStyle: { color: "#E3120B", borderColor: "#FFFFFF", borderWidth: 1.5 },
          data: [[qd1, pd]],
        },
      ],
    };
  }, [params, outcome, activePreset.unitLabel]);

  // Build ECharts option for Tab 2: Ricardian PPF Comparison
  const ricardianChartOption = useMemo<echarts.EChartsCoreOption>(() => {
    const xMax = Math.ceil(
      Math.max(ricardian.idnMaxA, ricardian.partnerMaxA, ricardian.idnTradeConsumption.a, ricardian.partnerTradeConsumption.a) * 1.15
    );
    const yMax = Math.ceil(
      Math.max(ricardian.idnMaxB, ricardian.partnerMaxB, ricardian.idnTradeConsumption.b, ricardian.partnerTradeConsumption.b) * 1.15
    );

    const rel = ricardian.worldRelPriceActive;
    const idnIncomeInB = ricardian.idnProduction.a * rel + ricardian.idnProduction.b;
    const tradeLineEndA = rel > 0 ? idnIncomeInB / rel : xMax;

    return {
      ...TERMINAL_CHART_BASE,
      legend: {
        top: 0,
        textStyle: { fontSize: 10, color: "#4A4640" },
      },
      grid: { top: 40, left: 54, right: 24, bottom: 44, containLabel: true },
      tooltip: {
        trigger: "item",
        backgroundColor: "#FFFFFF",
        borderColor: "#121212",
        borderWidth: 1,
        textStyle: { color: "#121212", fontSize: 11 },
        formatter: (info: any) => {
          if (Array.isArray(info.value)) {
            return `<strong>${info.seriesName}</strong><br/>${ricardianPair.goodA}: ${info.value[0].toFixed(1)} ${ricardianPair.goodAUnit}<br/>${ricardianPair.goodB}: ${info.value[1].toFixed(1)} ${ricardianPair.goodBUnit}`;
          }
          return info.seriesName;
        },
      },
      xAxis: {
        type: "value",
        name: `${ricardianPair.goodA} (${ricardianPair.goodAUnit})`,
        nameLocation: "middle",
        nameGap: 26,
        min: 0,
        max: xMax,
        axisLabel: { fontSize: 10, color: "#59554E" },
        splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
      },
      yAxis: {
        type: "value",
        name: `${ricardianPair.goodB} (${ricardianPair.goodBUnit})`,
        min: 0,
        max: yMax,
        axisLabel: { fontSize: 10, color: "#59554E" },
        splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
      },
      series: [
        {
          name: "PPF Indonesia",
          type: "line",
          showSymbol: false,
          data: [
            [0, ricardian.idnMaxB],
            [ricardian.idnMaxA, 0],
          ],
          lineStyle: { color: "#146C43", width: 2.5 },
        },
        {
          name: `PPF ${ricardianPartner.shortName}`,
          type: "line",
          showSymbol: false,
          data: [
            [0, ricardian.partnerMaxB],
            [ricardian.partnerMaxA, 0],
          ],
          lineStyle: { color: "#006BA2", width: 2.2, type: "dotted" },
        },
        {
          name: "Batas Konsumsi + Dagang (RI)",
          type: "line",
          showSymbol: false,
          data: [
            [0, Math.round(idnIncomeInB * 100) / 100],
            [Math.round(tradeLineEndA * 100) / 100, 0],
          ],
          lineStyle: { color: "#E3120B", width: 2, type: "dashed" },
        },
        {
          name: "Autarki RI (Tanpa Dagang)",
          type: "scatter",
          symbolSize: 10,
          itemStyle: { color: "#59554E", borderColor: "#FFFFFF", borderWidth: 1.5 },
          data: [[ricardian.idnAutarky.a, ricardian.idnAutarky.b]],
        },
        {
          name: "Produksi RI Saat Ini",
          type: "scatter",
          symbolSize: 10,
          itemStyle: { color: "#146C43", borderColor: "#FFFFFF", borderWidth: 1.5 },
          data: [[ricardian.idnProduction.a, ricardian.idnProduction.b]],
        },
        {
          name: "Konsumsi RI + Dagang",
          type: "scatter",
          symbolSize: 12,
          symbol: "diamond",
          itemStyle: { color: "#E3120B", borderColor: "#FFFFFF", borderWidth: 1.5 },
          data: [[ricardian.idnTradeConsumption.a, ricardian.idnTradeConsumption.b]],
        },
      ],
    };
  }, [ricardian, ricardianPair, ricardianPartner.shortName]);

  // Build ECharts option for Tab 3: ASEAN & Global Benchmark Bar Chart
  const benchmarkChartOption = useMemo<echarts.EChartsCoreOption>(() => {
    const labelMap: Record<BenchmarkMetric, string> = {
      avgTariffPct: "Tarif Rata-Rata (%)",
      tradeOpennessPct: "Keterbukaan Dagang (% PDB)",
      ntmIndex: "Indeks Hambatan Non-Tarif (0–100)",
    };

    const sorted = [...ASEAN_GLOBAL_BENCHMARKS].sort((a, b) => b[benchmarkMetric] - a[benchmarkMetric]);

    return {
      ...TERMINAL_CHART_BASE,
      legend: { show: false },
      grid: { top: 24, left: 24, right: 28, bottom: 28, containLabel: true },
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "shadow" },
        backgroundColor: "#FFFFFF",
        borderColor: "#121212",
        borderWidth: 1,
        textStyle: { color: "#121212", fontSize: 11 },
        formatter: (paramsArr: any) => {
          const item = Array.isArray(paramsArr) ? paramsArr[0] : paramsArr;
          const row = sorted[item.dataIndex];
          if (!row) return "";
          return `<strong>${row.country} (${row.region})</strong><br/>${labelMap[benchmarkMetric]}: ${row[benchmarkMetric]}<br/><span style="color:#59554E">${row.noteId}</span>`;
        },
      },
      xAxis: {
        type: "value",
        axisLabel: { fontSize: 10, color: "#59554E" },
        splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
      },
      yAxis: {
        type: "category",
        inverse: true,
        data: sorted.map((r) => r.country),
        axisLabel: { fontSize: 11, color: "#121212" },
      },
      series: [
        {
          name: labelMap[benchmarkMetric],
          type: "bar",
          barWidth: "60%",
          data: sorted.map((r) => ({
            value: r[benchmarkMetric],
            itemStyle: {
              color: r.code === "IDN" ? "#E3120B" : r.region === "ASEAN" ? "#146C43" : "#006BA2",
            },
          })),
          label: {
            show: true,
            position: "right",
            fontFamily: "IBM Plex Mono, monospace",
            fontSize: 10,
            color: "#121212",
          },
        },
      ],
    };
  }, [benchmarkMetric]);

  return (
    <section
      id="international-trade-simulator"
      className="glass-bento p-5 space-y-5"
      aria-label="Simulator Perdagangan Internasional dan Tarif Dagang"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E6E2DA] pb-4">
        <div className="max-w-2xl">
          <p className="text-[11px] font-medium text-[#59554E]">
            Ekonomi Internasional · Konteks Indonesia, ASEAN & Global
          </p>
          <h2 className="mt-1 font-serif text-xl font-bold leading-tight text-[#121212] text-balance">
            Simulator Perdagangan Internasional & Tarif Dagang
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[#59554E]">
            Uji bagaimana tarif, kuota, subsidi produksi, dan keunggulan komparatif memengaruhi
            harga domestik, penerima manfaat, serta efisiensi kesejahteraan bersih.
          </p>
        </div>

        {/* Interactive Tab Selector */}
        <div
          role="tablist"
          aria-label="Mode simulasi perdagangan internasional"
          className="flex flex-wrap items-center gap-1 rounded-md border border-[#D6D1C7] bg-[#FAF8F5] p-1"
        >
          {[
            { id: "tariff" as SimulatorTab, label: "Tarif & Kuota", icon: Scale },
            { id: "ricardian" as SimulatorTab, label: "Keunggulan Komparatif", icon: Ship },
            { id: "benchmark" as SimulatorTab, label: "Skenario & ASEAN", icon: Globe2 },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`flex min-h-[36px] items-center gap-1.5 whitespace-nowrap shrink-0 rounded px-3 py-1.5 text-xs font-medium transition-colors duration-150 ${
                  active
                    ? "bg-[#121212] text-white"
                    : "text-[#59554E] hover:bg-white hover:text-[#121212]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {statusNotice && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center justify-between gap-3 rounded-md border border-[#D6D1C7] bg-[#FAF8F5] px-3 py-2 text-xs text-[#121212]"
        >
          <span>{statusNotice}</span>
          <button
            type="button"
            onClick={() => setStatusNotice(null)}
            className="whitespace-nowrap shrink-0 text-[11px] font-medium text-[#59554E] hover:text-[#121212]"
          >
            Tutup
          </button>
        </div>
      )}

      {/* TAB 1: TARIFF, QUOTA & WELFARE */}
      {activeTab === "tariff" && (
        <div className="space-y-4">
          {/* Quick Indonesian Policy Preset Strip */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-medium text-[#59554E]">Studi kasus:</span>
            {TRADE_POLICY_PRESETS.map((preset) => {
              const active = preset.id === selectedPresetId;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyPreset(preset.id)}
                  className={`whitespace-nowrap shrink-0 rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors duration-150 ${
                    active
                      ? "border-[#E3120B] bg-[#E3120B] text-white"
                      : "border-[#D6D1C7] bg-white text-[#3F3D39] hover:border-[#121212]"
                  }`}
                >
                  {preset.shortLabel}
                </button>
              );
            })}
          </div>

          {/* Two-Zone Sandbox Layout: Left Stage (65%) + Right Controls (35%) */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-stretch">
            <div className="lg:col-span-8 flex flex-col gap-2">
              <ChartContainer
                title={`Keseimbangan Pasar: ${activePreset.label}`}
                subtitle={`${activePreset.contextBadge} · ${
                  outcome.scale === "kecil"
                    ? "Negara Kecil (price-taker)"
                    : "Negara Besar (memengaruhi harga dunia)"
                }`}
                option={tradeChartOption}
                height={360}
              />

              {/* Dual-coded legend strip */}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 px-1 text-[11px] text-[#59554E]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#006BA2]" aria-hidden="true" />
                  Permintaan / Harga Dunia
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#146C43]" aria-hidden="true" />
                  Penawaran / ΔPS (+)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#B45309]" aria-hidden="true" />
                  {params.instrument === "kuota" ? "Rente Kuota" : "Penerimaan Tarif"}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#E3120B]" aria-hidden="true" />
                  Kerugian Bobot Mati (DWL)
                </span>
              </div>
            </div>

            {/* Control & Concept Deck */}
            <div className="lg:col-span-4 flex flex-col justify-between gap-4 rounded-md border border-[#E6E2DA] bg-[#FAF8F5] p-4">
              <div className="space-y-4">
                {/* Instrument toggle */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#121212]">Instrumen Kebijakan</label>
                  <div className="grid grid-cols-3 gap-1 rounded-md border border-[#D6D1C7] bg-white p-1">
                    {(
                      [
                        { id: "tarif", label: "Tarif" },
                        { id: "kuota", label: "Kuota" },
                        { id: "subsidi", label: "Subsidi" },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleInstrumentChange(opt.id)}
                        className={`min-h-[34px] whitespace-nowrap rounded px-2 py-1 text-xs font-medium transition-colors ${
                          params.instrument === opt.id
                            ? "bg-[#121212] text-white"
                            : "text-[#59554E] hover:bg-[#FAF8F5] hover:text-[#121212]"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Economy Scale toggle */}
                {params.instrument !== "subsidi" && (
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-[#121212]">Skala Ekonomi</label>
                    <div className="grid grid-cols-2 gap-1 rounded-md border border-[#D6D1C7] bg-white p-1">
                      <button
                        type="button"
                        onClick={() => handleScaleChange("kecil")}
                        className={`min-h-[34px] whitespace-nowrap rounded px-2 py-1 text-xs font-medium transition-colors ${
                          params.scale === "kecil"
                            ? "bg-[#006BA2] text-white"
                            : "text-[#59554E] hover:bg-[#FAF8F5] hover:text-[#121212]"
                        }`}
                      >
                        Negara Kecil
                      </button>
                      <button
                        type="button"
                        onClick={() => handleScaleChange("besar")}
                        className={`min-h-[34px] whitespace-nowrap rounded px-2 py-1 text-xs font-medium transition-colors ${
                          params.scale === "besar"
                            ? "bg-[#006BA2] text-white"
                            : "text-[#59554E] hover:bg-[#FAF8F5] hover:text-[#121212]"
                        }`}
                      >
                        Negara Besar
                      </button>
                    </div>
                  </div>
                )}

                {/* Primary Policy Slider */}
                {params.instrument === "tarif" && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <label htmlFor="trade-tariff-slider" className="font-medium text-[#121212]">
                        Tarif Impor per Unit
                      </label>
                      <span className="font-mono-tabular font-semibold text-[#E3120B]">
                        {params.tariff.toFixed(0)} ({Math.round((params.tariff / Math.max(1, params.worldPrice)) * 100)}%)
                      </span>
                    </div>
                    <input
                      id="trade-tariff-slider"
                      type="range"
                      min={0}
                      max={maxTariffSlider}
                      step={1}
                      value={Math.min(params.tariff, maxTariffSlider)}
                      onChange={(e) => setParams((p) => ({ ...p, tariff: Number(e.target.value) }))}
                      className="w-full accent-[#E3120B]"
                    />
                    <div className="flex justify-between font-mono-tabular text-[10px] text-[#59554E]">
                      <span>0 (Bebas)</span>
                      <span>Batas Autarki: ~{Math.round(outcome.autarkyPrice - outcome.freeTradeWorldPrice)}</span>
                    </div>
                  </div>
                )}

                {params.instrument === "kuota" && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <label htmlFor="trade-quota-slider" className="font-medium text-[#121212]">
                        Batas Kuota Impor
                      </label>
                      <span className="font-mono-tabular font-semibold text-[#B45309]">
                        {Math.min(params.quota, maxQuotaSlider).toFixed(0)} unit
                      </span>
                    </div>
                    <input
                      id="trade-quota-slider"
                      type="range"
                      min={0}
                      max={maxQuotaSlider}
                      step={1}
                      value={Math.min(params.quota, maxQuotaSlider)}
                      onChange={(e) => setParams((p) => ({ ...p, quota: Number(e.target.value) }))}
                      className="w-full accent-[#B45309]"
                    />
                    <div className="flex justify-between font-mono-tabular text-[10px] text-[#59554E]">
                      <span>0 (Embargo)</span>
                      <span>Impor Bebas: {outcome.freeTradeImports.toFixed(0)} unit</span>
                    </div>
                  </div>
                )}

                {params.instrument === "subsidi" && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <label htmlFor="trade-subsidy-slider" className="font-medium text-[#121212]">
                        Subsidi Produksi Domestik
                      </label>
                      <span className="font-mono-tabular font-semibold text-[#146C43]">
                        {params.subsidy.toFixed(0)} / unit
                      </span>
                    </div>
                    <input
                      id="trade-subsidy-slider"
                      type="range"
                      min={0}
                      max={maxSubsidySlider}
                      step={1}
                      value={Math.min(params.subsidy, maxSubsidySlider)}
                      onChange={(e) => setParams((p) => ({ ...p, subsidy: Number(e.target.value) }))}
                      className="w-full accent-[#146C43]"
                    />
                    <div className="flex justify-between font-mono-tabular text-[10px] text-[#59554E]">
                      <span>0</span>
                      <span>{maxSubsidySlider} / unit</span>
                    </div>
                  </div>
                )}

                {/* World Price Slider */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="trade-world-price-slider" className="font-medium text-[#121212]">
                      Harga Dunia Dasar (Pw)
                    </label>
                    <span className="font-mono-tabular font-semibold text-[#006BA2]">
                      {params.worldPrice.toFixed(0)}
                    </span>
                  </div>
                  <input
                    id="trade-world-price-slider"
                    type="range"
                    min={15}
                    max={Math.max(20, Math.floor(outcome.autarkyPrice - 4))}
                    step={1}
                    value={Math.min(params.worldPrice, Math.floor(outcome.autarkyPrice - 4))}
                    onChange={(e) => setParams((p) => ({ ...p, worldPrice: Number(e.target.value) }))}
                    className="w-full accent-[#006BA2]"
                  />
                </div>

                {/* Live Cause-Effect Narrative */}
                <div className="rounded border border-[#E6E2DA] bg-white p-3 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-[#121212]">
                    <span>Intuisi Kebijakan</span>
                    {outcome.isProhibitive && (
                      <span className="font-mono-tabular text-[#E3120B]">Status: Prohibitif</span>
                    )}
                  </div>
                  <p className="text-[11px] leading-relaxed text-[#3F3D39]">
                    {outcome.narrativeId}
                  </p>
                </div>
              </div>

              {/* Save & Reset Actions */}
              <div className="space-y-2 border-t border-[#E6E2DA] pt-3">
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={scenarioName}
                    onChange={(e) => setScenarioName(e.target.value)}
                    placeholder="Nama skenario (opsional)"
                    aria-label="Nama skenario yang akan disimpan"
                    className="min-w-0 flex-1 rounded border border-[#D6D1C7] bg-white px-2.5 py-1.5 text-xs text-[#121212] placeholder:text-[#787268] focus:border-[#121212] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleSaveScenario}
                    className="inline-flex min-h-[34px] shrink-0 items-center gap-1 whitespace-nowrap rounded bg-[#121212] px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#333333]"
                  >
                    <Save className="h-3.5 w-3.5" aria-hidden="true" />
                    Simpan
                  </button>
                </div>
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={handleResetCurrent}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#59554E] hover:text-[#121212]"
                  >
                    <RotateCcw className="h-3 w-3" aria-hidden="true" />
                    Reset Preset
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowFormulas((v) => !v)}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#006BA2] hover:underline"
                  >
                    {showFormulas ? "Sembunyikan Rumus" : "Lihat Rincian Rumus"}
                    {showFormulas ? (
                      <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* 4-Column KPI Summary Strip */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard
              title="Harga Konsumen (Pd)"
              value={outcome.consumerPrice.toFixed(1)}
              deltaText={
                outcome.consumerPrice > outcome.freeTradeWorldPrice
                  ? `+${Math.round(
                      ((outcome.consumerPrice - outcome.freeTradeWorldPrice) /
                        Math.max(1, outcome.freeTradeWorldPrice)) *
                        100
                    )}%`
                  : "0%"
              }
              deltaTone={outcome.consumerPrice > outcome.freeTradeWorldPrice ? "negative" : "neutral"}
              meta={[
                `Pw awal: ${outcome.freeTradeWorldPrice.toFixed(1)}`,
                ...(outcome.scale === "besar"
                  ? [`Pw baru: ${outcome.effectiveWorldPrice.toFixed(1)}`]
                  : ["Price-taker"]),
              ]}
            />
            <KpiCard
              title="Volume Impor (M)"
              value={`${outcome.imports.toFixed(1)} unit`}
              deltaText={fmtSigned(outcome.imports - outcome.freeTradeImports)}
              deltaTone={outcome.imports < outcome.freeTradeImports ? "warning" : "neutral"}
              meta={[`Impor bebas: ${outcome.freeTradeImports.toFixed(1)} unit`]}
            />
            <KpiCard
              title={
                params.instrument === "kuota"
                  ? "Rente Kuota"
                  : params.instrument === "subsidi"
                  ? "Biaya Subsidi Fiskal"
                  : "Penerimaan Tarif"
              }
              value={
                params.instrument === "kuota"
                  ? outcome.quotaRent.toFixed(1)
                  : params.instrument === "subsidi"
                  ? `-${outcome.subsidyCost.toFixed(1)}`
                  : outcome.governmentRevenue.toFixed(1)
              }
              deltaTone={params.instrument === "subsidi" ? "negative" : "warning"}
              meta={[
                params.instrument === "kuota"
                  ? "Pemegang izin impor"
                  : params.instrument === "subsidi"
                  ? "Beban anggaran negara"
                  : "Masuk kas negara",
              ]}
            />
            <KpiCard
              title="Kesejahteraan Bersih"
              value={fmtSigned(outcome.netWelfareChange)}
              deltaText={`DWL ${outcome.totalDwl.toFixed(1)}`}
              deltaTone={outcome.netWelfareChange >= 0 ? "positive" : "negative"}
              meta={[
                outcome.termsOfTradeGain > 0
                  ? `ToT: +${outcome.termsOfTradeGain.toFixed(1)}`
                  : "Efek efisiensi total",
              ]}
            />
          </div>

          {/* Optional Progressive Disclosure: Exact Welfare Decomposition & Formulas */}
          {showFormulas && (
            <div className="rounded-md border border-[#D6D1C7] bg-[#FAF8F5] p-4 space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#E6E2DA] pb-2">
                <h3 className="font-serif text-sm font-bold text-[#121212]">
                  Rincian Dekomposisi Kesejahteraan & Rumus Area
                </h3>
                <span className="font-mono-tabular text-[11px] text-[#59554E]">
                  Identitas: ΔCS + ΔPS + {params.instrument === "kuota" ? "Rente" : params.instrument === "subsidi" ? "−Subsidi" : "Tarif"} = ΔKesejahteraan Bersih
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3 font-mono-tabular text-xs md:grid-cols-5">
                <div className="rounded border border-[#E6E2DA] bg-white p-2.5">
                  <div className="text-[10px] text-[#59554E]">Δ Surplus Konsumen</div>
                  <div className="mt-1 font-semibold text-[#121212]">{fmtSigned(outcome.consumerSurplusChange)}</div>
                  <div className="mt-0.5 text-[10px] text-[#59554E]">−½·(Qd0+Qd1)·ΔPd</div>
                </div>
                <div className="rounded border border-[#E6E2DA] bg-white p-2.5">
                  <div className="text-[10px] text-[#59554E]">Δ Surplus Produsen</div>
                  <div className="mt-1 font-semibold text-[#146C43]">{fmtSigned(outcome.producerSurplusChange)}</div>
                  <div className="mt-0.5 text-[10px] text-[#59554E]">+½·(Qs0+Qs1)·ΔPp</div>
                </div>
                <div className="rounded border border-[#E6E2DA] bg-white p-2.5">
                  <div className="text-[10px] text-[#59554E]">
                    {params.instrument === "kuota" ? "Rente Kuota" : params.instrument === "subsidi" ? "Biaya Subsidi" : "Kas Negara"}
                  </div>
                  <div className="mt-1 font-semibold text-[#B45309]">
                    {params.instrument === "subsidi"
                      ? `-${outcome.subsidyCost.toFixed(2)}`
                      : fmtSigned(params.instrument === "kuota" ? outcome.quotaRent : outcome.governmentRevenue)}
                  </div>
                  <div className="mt-0.5 text-[10px] text-[#59554E]">
                    {params.instrument === "subsidi" ? "s × Qs1" : "(Pd−Pw*) × Impor"}
                  </div>
                </div>
                <div className="rounded border border-[#E6E2DA] bg-white p-2.5">
                  <div className="text-[10px] text-[#59554E]">DWL Produksi + Konsumsi</div>
                  <div className="mt-1 font-semibold text-[#E3120B]">
                    {outcome.totalDwl.toFixed(2)}
                  </div>
                  <div className="mt-0.5 text-[10px] text-[#59554E]">
                    {outcome.dwlProduction.toFixed(1)} + {outcome.dwlConsumption.toFixed(1)}
                  </div>
                </div>
                <div className="rounded border border-[#E6E2DA] bg-white p-2.5">
                  <div className="text-[10px] text-[#59554E]">Efek Terms of Trade</div>
                  <div className="mt-1 font-semibold text-[#006BA2]">
                    {fmtSigned(outcome.termsOfTradeGain)}
                  </div>
                  <div className="mt-0.5 text-[10px] text-[#59554E]">(Pw0−Pw*) × Impor</div>
                </div>
              </div>
              <p className="text-[11px] text-[#59554E]">{activePreset.policyNoteId}</p>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: RICARDIAN COMPARATIVE ADVANTAGE & PPF */}
      {activeTab === "ricardian" && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-stretch">
            <div className="lg:col-span-8">
              <ChartContainer
                title={`PPF & Keuntungan Perdagangan: Indonesia vs ${ricardianPartner.name}`}
                subtitle={`${ricardianPair.label} · ${ricardianPair.contextId}`}
                option={ricardianChartOption}
                height={370}
              />
            </div>

            <div className="lg:col-span-4 flex flex-col justify-between gap-4 rounded-md border border-[#E6E2DA] bg-[#FAF8F5] p-4">
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="ricardian-partner" className="text-xs font-semibold text-[#121212]">
                    Negara Mitra Dagang
                  </label>
                  <select
                    id="ricardian-partner"
                    value={partnerCode}
                    onChange={(e) => {
                      setPartnerCode(e.target.value);
                      setWorldRelPriceOverride(undefined);
                    }}
                    className="w-full rounded border border-[#D6D1C7] bg-white px-2.5 py-2 text-xs text-[#121212] focus:border-[#121212] focus:outline-none"
                  >
                    {RICARDIAN_PARTNERS.map((p) => (
                      <option key={p.code} value={p.code}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                  <p className="text-[11px] text-[#59554E]">{ricardianPartner.summaryId}</p>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="ricardian-pair" className="text-xs font-semibold text-[#121212]">
                    Pasangan Komoditas
                  </label>
                  <select
                    id="ricardian-pair"
                    value={pairId}
                    onChange={(e) => {
                      setPairId(e.target.value);
                      setWorldRelPriceOverride(undefined);
                    }}
                    className="w-full rounded border border-[#D6D1C7] bg-white px-2.5 py-2 text-xs text-[#121212] focus:border-[#121212] focus:outline-none"
                  >
                    {RICARDIAN_COMMODITY_PAIRS.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="ricardian-rel-price" className="font-medium text-[#121212]">
                      Harga Relatif Dunia (Pa / Pb)
                    </label>
                    <span className="font-mono-tabular font-semibold text-[#E3120B]">
                      {ricardian.worldRelPriceActive.toFixed(2)}
                    </span>
                  </div>
                  <input
                    id="ricardian-rel-price"
                    type="range"
                    min={Math.max(0.1, Math.floor(ricardian.worldRelPriceMin * 70) / 100)}
                    max={Math.ceil(ricardian.worldRelPriceMax * 130) / 100}
                    step={0.01}
                    value={ricardian.worldRelPriceActive}
                    onChange={(e) => setWorldRelPriceOverride(Number(e.target.value))}
                    className="w-full accent-[#E3120B]"
                  />
                  <div className="flex justify-between font-mono-tabular text-[10px] text-[#59554E]">
                    <span>Min Untung: {ricardian.worldRelPriceMin.toFixed(2)}</span>
                    <span>Maks Untung: {ricardian.worldRelPriceMax.toFixed(2)}</span>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="ricardian-labor-share" className="font-medium text-[#121212]">
                      Alokasi Tenaga Kerja RI ke {ricardianPair.goodA}
                    </label>
                    <span className="font-mono-tabular font-semibold text-[#146C43]">
                      {Math.round(idnLaborShareA * 100)}%
                    </span>
                  </div>
                  <input
                    id="ricardian-labor-share"
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={Math.round(idnLaborShareA * 100)}
                    onChange={(e) => setIdnLaborShareA(Number(e.target.value) / 100)}
                    className="w-full accent-[#146C43]"
                  />
                </div>
              </div>

              <div className="rounded border border-[#E6E2DA] bg-white p-3 space-y-1">
                <div className="flex items-center justify-between text-[11px] font-semibold text-[#121212]">
                  <span>Pola Spesialisasi</span>
                  <span className={`font-mono-tabular ${ricardian.isTradeMutuallyBeneficial ? "text-[#146C43]" : "text-[#E3120B]"}`}>
                    {ricardian.isTradeMutuallyBeneficial ? "Saling Menguntungkan" : "Di Luar Rentang"}
                  </span>
                </div>
                <p className="text-[11px] leading-relaxed text-[#3F3D39]">{ricardian.narrativeId}</p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard
              title="Keunggulan Komparatif RI"
              value={
                ricardian.idnCompAdv === "A"
                  ? ricardianPair.goodA
                  : ricardian.idnCompAdv === "B"
                  ? ricardianPair.goodB
                  : "Seimbang"
              }
              deltaTone="positive"
              meta={[
                `1 ${ricardianPair.goodA} = ${ricardian.idnOppCostA.toFixed(2)} ${ricardianPair.goodB}`,
              ]}
            />
            <KpiCard
              title={`Keunggulan ${ricardianPartner.shortName}`}
              value={
                ricardian.partnerCompAdv === "A"
                  ? ricardianPair.goodA
                  : ricardian.partnerCompAdv === "B"
                  ? ricardianPair.goodB
                  : "Seimbang"
              }
              deltaTone="neutral"
              meta={[
                `1 ${ricardianPair.goodA} = ${ricardian.partnerOppCostA.toFixed(2)} ${ricardianPair.goodB}`,
              ]}
            />
            <KpiCard
              title="Keuntungan Dagang RI"
              value={`${fmtSigned(ricardian.idnGainValueInB)} ${ricardianPair.goodBUnit}`}
              deltaTone={ricardian.idnGainValueInB > 0 ? "positive" : "negative"}
              meta={[`Setara nilai dalam ${ricardianPair.goodB}`]}
            />
            <KpiCard
              title={`Keuntungan ${ricardianPartner.shortName}`}
              value={`${fmtSigned(ricardian.partnerGainValueInB)} ${ricardianPair.goodBUnit}`}
              deltaTone={ricardian.partnerGainValueInB > 0 ? "positive" : "negative"}
              meta={[`Setara nilai dalam ${ricardianPair.goodB}`]}
            />
          </div>
        </div>
      )}

      {/* TAB 3: SCENARIOS, ASEAN BENCHMARK & SAVED WORKBENCH */}
      {activeTab === "benchmark" && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* ASEAN + Global Bar Chart */}
            <div className="lg:col-span-7">
              <ChartContainer
                title="Perbandingan Keterbukaan & Tarif: Indonesia vs ASEAN & Global"
                subtitle="Data ilustratif terkalibrasi secara struktural untuk perbandingan edukatif"
                option={benchmarkChartOption}
                height={320}
                rightSlot={
                  <div className="flex items-center gap-1 rounded border border-[#D6D1C7] bg-[#FAF8F5] p-0.5">
                    {(
                      [
                        { id: "avgTariffPct", label: "Tarif %" },
                        { id: "tradeOpennessPct", label: "Keterbukaan" },
                        { id: "ntmIndex", label: "Non-Tarif" },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setBenchmarkMetric(m.id)}
                        className={`whitespace-nowrap rounded px-2 py-1 text-[10px] font-medium transition-colors ${
                          benchmarkMetric === m.id
                            ? "bg-[#121212] text-white"
                            : "text-[#59554E] hover:text-[#121212]"
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                }
              />
            </div>

            {/* Policy Preset Cards */}
            <div className="lg:col-span-5 flex flex-col gap-2.5">
              <h3 className="font-serif text-sm font-bold text-[#121212]">
                Preset Studi Kasus Kebijakan
              </h3>
              <div className="divide-y divide-[#E6E2DA] rounded-md border border-[#E6E2DA] bg-[#FAF8F5]">
                {TRADE_POLICY_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyPreset(preset.id, true)}
                    className="group flex w-full items-start justify-between gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-white"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#121212] group-hover:text-[#E3120B]">
                        {preset.label}
                      </div>
                      <p className="mt-0.5 text-[11px] leading-snug text-[#59554E]">
                        {preset.descriptionId}
                      </p>
                    </div>
                    <ArrowRight
                      className="mt-1 h-4 w-4 shrink-0 text-[#59554E] transition-transform group-hover:translate-x-0.5 group-hover:text-[#E3120B]"
                      aria-hidden="true"
                    />
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Saved Scenarios LocalStorage Comparison Table */}
          <div className="rounded-md border border-[#E6E2DA] bg-white p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EDE9E0] pb-2.5">
              <div>
                <h3 className="font-serif text-sm font-bold text-[#121212]">
                  Perbandingan Skenario Tersimpan
                </h3>
                <p className="text-[11px] text-[#59554E]">
                  Disimpan lokal di browser Anda ({savedScenarios.length}/6 slot).
                </p>
              </div>
              {savedScenarios.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearScenarios}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#E3120B] hover:underline"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Hapus Semua
                </button>
              )}
            </div>

            {savedScenarios.length === 0 ? (
              <p className="py-4 text-center text-xs text-[#59554E]">
                Belum ada skenario tersimpan. Atur slider pada tab Tarif & Kuota lalu tekan Simpan untuk membandingkan dampak beberapa kebijakan.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[600px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E6E2DA] text-[11px] font-medium text-[#59554E]">
                      <th className="py-2 pr-3">Nama Skenario</th>
                      <th className="py-2 pr-3">Instrumen</th>
                      <th className="py-2 pr-3 text-right">Harga Pd</th>
                      <th className="py-2 pr-3 text-right">Impor</th>
                      <th className="py-2 pr-3 text-right">DWL</th>
                      <th className="py-2 pr-3 text-right">Kesejahteraan</th>
                      <th className="py-2 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EDE9E0] font-mono-tabular">
                    {savedScenarios.map((sc) => (
                      <tr key={sc.id} className="hover:bg-[#FAF8F5]">
                        <td className="py-2 pr-3 font-sans font-medium text-[#121212]">
                          {sc.name}
                          <div className="text-[10px] font-normal text-[#59554E]">{sc.createdAt}</div>
                        </td>
                        <td className="py-2 pr-3 font-sans capitalize text-[#3F3D39]">
                          {sc.instrument} · {sc.scale}
                        </td>
                        <td className="py-2 pr-3 text-right text-[#121212]">
                          {sc.domesticPrice.toFixed(1)}
                        </td>
                        <td className="py-2 pr-3 text-right text-[#006BA2]">
                          {sc.imports.toFixed(1)}
                        </td>
                        <td className="py-2 pr-3 text-right text-[#E3120B]">
                          {sc.totalDwl.toFixed(1)}
                        </td>
                        <td
                          className={`py-2 pr-3 text-right font-semibold ${
                            sc.netWelfareChange >= 0 ? "text-[#146C43]" : "text-[#E3120B]"
                          }`}
                        >
                          {fmtSigned(sc.netWelfareChange)}
                        </td>
                        <td className="py-2 text-right font-sans">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleLoadScenario(sc)}
                              className="text-[11px] font-medium text-[#006BA2] hover:underline"
                            >
                              Muat
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteScenario(sc.id)}
                              aria-label={`Hapus skenario ${sc.name}`}
                              className="text-[#59554E] hover:text-[#E3120B]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
