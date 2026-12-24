import { useMemo, useState } from "react";
import * as echarts from "echarts";
import {
  Bookmark,
  Coins,
  Globe,
  RotateCcw,
  Save,
  Sliders,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { ChartContainer, TERMINAL_CHART_BASE } from "./ChartContainer";
import { KpiCard } from "./UiPrimitives";
import {
  DEFAULT_PAYMENT_PARAMS,
  PAYMENT_CASE_STUDIES,
  PAYMENT_PRESETS,
  PaymentCaseStudy,
  PaymentCbdcParams,
  PaymentLiquidityStatus,
  SavedPaymentScenario,
  buildCapRecyclingSweep,
  buildInstantRailMdrSweep,
  buildRateSpreadSweep,
  clearPaymentScenarios,
  deletePaymentScenario,
  loadSavedPaymentScenarios,
  runPaymentCbdcSimulation,
  savePaymentScenario,
} from "../engines/paymentCbdcEngine";

type PaymentTab = "cycle" | "sensitivity" | "cases" | "scenarios";
type CycleChartMode = "credit_shift" | "velocity";
type InstantRailMetric = "savings" | "msme";
type GlobalMode = "adoption_shift" | "savings_inclusion";

function statusColor(status: PaymentLiquidityStatus): string {
  if (status === "Ekosistem Digital Berimbang & Inklusif") return "#146C43";
  if (status === "Likuiditas Dijaga Daur Ulang BI") return "#006BA2";
  if (status === "Transisi Pembayaran Digital Bertahap") return "#B45309";
  return "#E3120B";
}

function statusTone(
  status: PaymentLiquidityStatus
): "positive" | "negative" | "warning" | "neutral" {
  if (status === "Ekosistem Digital Berimbang & Inklusif") return "positive";
  if (status === "Likuiditas Dijaga Daur Ulang BI") return "neutral";
  if (status === "Transisi Pembayaran Digital Bertahap") return "warning";
  return "negative";
}

interface SliderSpec {
  key: keyof PaymentCbdcParams;
  label: string;
  min: number;
  max: number;
  step: number;
  unit: string;
  hint: string;
}

const CBDC_DESIGN_SLIDERS: SliderSpec[] = [
  {
    key: "cbdcHoldingCap",
    label: "Batas Kepemilikan CBDC Ritel",
    min: 1,
    max: 50,
    step: 1,
    unit: "Jt Rp",
    hint: "Plafon saldo per dompet individu; nilai 45–50 Juta mendekati tanpa batas.",
  },
  {
    key: "cbdcTieredRate",
    label: "Suku Bunga CBDC Tingkat Atas",
    min: 0,
    max: 4.0,
    step: 0.25,
    unit: "%",
    hint: "Bunga saldo besar (Bindseil tiering); bunga >0% memicu konversi tabungan.",
  },
  {
    key: "cbLiquidityRecycling",
    label: "Daur Ulang Likuiditas Bank Sentral",
    min: 0,
    max: 100,
    step: 2,
    unit: "%",
    hint: "Porsi dana CBDC yang dipinjamkan kembali oleh BI ke perbankan komersial.",
  },
  {
    key: "bankCasaRate",
    label: "Imbal Hasil CASA Bank Komersial",
    min: 0.5,
    max: 5.0,
    step: 0.25,
    unit: "%",
    hint: "Bunga rata-rata giro & tabungan bank untuk menahan migrasi ke CBDC.",
  },
  {
    key: "bankingStressShock",
    label: "Tekanan Kepercayaan Perbankan",
    min: 0,
    max: 80,
    step: 2,
    unit: "%",
    hint: "Intensitas kepanikan pasar yang mendorong pelarian simpanan ke aset bank sentral.",
  },
];

const PAYMENT_RAIL_SLIDERS: SliderSpec[] = [
  {
    key: "instantRailAdoption",
    label: "Adopsi Rel Pembayaran Instan (QRIS/Pix)",
    min: 15,
    max: 96,
    step: 1,
    unit: "%",
    hint: "Pangsa transaksi ritel & bisnis melalui sistem pembayaran instan antardompet.",
  },
  {
    key: "merchantMdrFee",
    label: "Tarif Biaya Pedagang (MDR Ritel)",
    min: 0,
    max: 2.5,
    step: 0.05,
    unit: "%",
    hint: "Potongan biaya transaksi per pembayaran QR/digital bagi pelaku UMKM.",
  },
  {
    key: "offlineResilience",
    label: "Ketahanan CBDC Luring & Wilayah 3T",
    min: 10,
    max: 95,
    step: 1,
    unit: "poin",
    hint: "Kemampuan transaksi perangkat-ke-perangkat tanpa sinyal internet stabil.",
  },
  {
    key: "interoperabilityScore",
    label: "Interoperabilitas & Setelmen Lintas Batas",
    min: 20,
    max: 95,
    step: 1,
    unit: "poin",
    hint: "Konektivitas QR lintas negara ASEAN (LCT) dan antar-penyelenggara dompet.",
  },
  {
    key: "privacyAuditBalance",
    label: "Keseimbangan Privasi Mikro & AML",
    min: 20,
    max: 95,
    step: 1,
    unit: "poin",
    hint: "Perlindungan privasi transaksi ritel kecil sambil mencegah pencucian uang.",
  },
];

export function PaymentCbdcSimulator() {
  const [activeTab, setActiveTab] = useState<PaymentTab>("cycle");
  const [selectedCaseId, setSelectedCaseId] = useState<string>(
    PAYMENT_CASE_STUDIES[0].id
  );
  const [params, setParams] = useState<PaymentCbdcParams>({
    ...DEFAULT_PAYMENT_PARAMS,
  });
  const [cycleMode, setCycleMode] = useState<CycleChartMode>("credit_shift");
  const [instantMetric, setInstantMetric] =
    useState<InstantRailMetric>("savings");
  const [globalMode, setGlobalMode] =
    useState<GlobalMode>("adoption_shift");
  const [savedScenarios, setSavedScenarios] = useState<SavedPaymentScenario[]>(
    () => loadSavedPaymentScenarios()
  );
  const [scenarioName, setScenarioName] = useState<string>("");
  const [statusNotice, setStatusNotice] = useState<{
    text: string;
    tone: "info" | "warn";
  } | null>(null);

  const activeCase =
    PAYMENT_CASE_STUDIES.find((c) => c.id === selectedCaseId) ??
    PAYMENT_CASE_STUDIES[0];

  const result = useMemo(() => runPaymentCbdcSimulation(params), [params]);

  const capRecycleSweep = useMemo(
    () =>
      activeTab === "sensitivity" ? buildCapRecyclingSweep(params) : [],
    [activeTab, params]
  );

  const rateSpreadSweep = useMemo(
    () => (activeTab === "sensitivity" ? buildRateSpreadSweep(params) : []),
    [activeTab, params]
  );

  const instantMdrSweep = useMemo(
    () =>
      activeTab === "sensitivity" ? buildInstantRailMdrSweep(params) : [],
    [activeTab, params]
  );

  const globalBenchmarks = useMemo(() => {
    return PAYMENT_CASE_STUDIES.map((cs) => ({
      cs,
      sim: runPaymentCbdcSimulation(cs.defaultParams),
    }));
  }, []);

  const handleSelectCase = (id: string) => {
    const next = PAYMENT_CASE_STUDIES.find((c) => c.id === id);
    if (!next) return;
    setSelectedCaseId(id);
    setParams({ ...next.defaultParams });
    setStatusNotice({
      text: `Studi kasus ${next.shortLabel} dimuat (${next.categoryTag}).`,
      tone: "info",
    });
  };

  const handleApplyPreset = (presetId: string) => {
    const preset = PAYMENT_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setParams({ ...preset.params });
    setStatusNotice({
      text: `Prasetel "${preset.label}" diterapkan ke simulasi sistem pembayaran.`,
      tone: "info",
    });
  };

  const handleReset = () => {
    setSelectedCaseId(PAYMENT_CASE_STUDIES[0].id);
    setParams({ ...DEFAULT_PAYMENT_PARAMS });
    setStatusNotice({
      text: "Parameter dikembalikan ke basis QRIS, BI-FAST & Proyek Garuda Indonesia.",
      tone: "info",
    });
  };

  const handleLoadCase = (cs: PaymentCaseStudy) => {
    setSelectedCaseId(cs.id);
    setParams({ ...cs.defaultParams });
    setActiveTab("cycle");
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
    const next = savePaymentScenario(trimmed, activeCase, params, result);
    setSavedScenarios(next);
    setScenarioName("");
    setStatusNotice({
      text: `Skenario "${trimmed}" tersimpan (${next.length}/6 slot terisi).`,
      tone: "info",
    });
  };

  const handleLoadScenario = (sc: SavedPaymentScenario) => {
    setSelectedCaseId(sc.caseId);
    setParams({ ...sc.params });
    setActiveTab("cycle");
    setStatusNotice({
      text: `Skenario "${sc.name}" dimuat kembali ke simulator.`,
      tone: "info",
    });
  };

  // Tab 1 Chart A: 12-Quarter Liquidity Shift & Bank Credit Capacity
  const cycleChartOption = useMemo<echarts.EChartsCoreOption>(() => {
    const labels = result.timeline.map((t) => t.label);
    const isCreditShift = cycleMode === "credit_shift";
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
      yAxis: isCreditShift
        ? [
            {
              type: "value",
              name: "Kapasitas Kredit",
              nameTextStyle: { color: "#006BA2", fontSize: 10 },
              splitLine: { lineStyle: { color: "#EDE9E0" } },
              axisLabel: { color: "#006BA2", fontSize: 11 },
            },
            {
              type: "value",
              name: "Migrasi CASA (%)",
              nameTextStyle: { color: "#E3120B", fontSize: 10 },
              splitLine: { show: false },
              axisLabel: { color: "#E3120B", fontSize: 11 },
            },
          ]
        : [
            {
              type: "value",
              name: "Kecepatan Uang (x)",
              nameTextStyle: { color: "#146C43", fontSize: 10 },
              splitLine: { lineStyle: { color: "#EDE9E0" } },
              axisLabel: { color: "#146C43", fontSize: 11 },
            },
          ],
      series: isCreditShift
        ? [
            {
              name: "Kapasitas Kredit Bank Aktif",
              type: "line",
              smooth: true,
              lineStyle: { width: 2.5, color: "#006BA2" },
              itemStyle: { color: "#006BA2" },
              data: result.timeline.map((t) => t.creditCapacityIdx),
            },
            {
              name: "Kredit Tanpa Cap & Daur Ulang",
              type: "line",
              smooth: true,
              lineStyle: { width: 1.8, type: "dashed", color: "#66625A" },
              itemStyle: { color: "#66625A" },
              data: result.timeline.map((t) => t.uncappedStressCreditIdx),
            },
            {
              name: "Migrasi Deposito ke CBDC (%)",
              type: "bar",
              yAxisIndex: 1,
              barMaxWidth: 18,
              itemStyle: { color: "rgba(227, 18, 11, 0.35)" },
              data: result.timeline.map((t) => t.depositShiftPct),
            },
          ]
        : [
            {
              name: "Kecepatan Perputaran Uang Digital (x)",
              type: "line",
              smooth: true,
              lineStyle: { width: 2.5, color: "#146C43" },
              itemStyle: { color: "#146C43" },
              areaStyle: { color: "rgba(20, 108, 67, 0.09)" },
              data: result.timeline.map((t) => t.digitalVelocityIdx),
            },
          ],
    };
  }, [result.timeline, cycleMode]);

  // Tab 1 Chart B: Payment Channel Share Allocation
  const channelChartOption = useMemo<echarts.EChartsCoreOption>(() => {
    const labels = result.channels.map((c) => c.label);
    return {
      ...TERMINAL_CHART_BASE,
      legend: {
        top: 0,
        right: 0,
        itemWidth: 10,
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
          name: "Pangsa Transaksi (%)",
          nameTextStyle: { color: "#006BA2", fontSize: 10 },
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { color: "#006BA2", fontSize: 11 },
        },
        {
          type: "value",
          name: "Jangkauan UMKM",
          nameTextStyle: { color: "#146C43", fontSize: 10 },
          splitLine: { show: false },
          axisLabel: { color: "#146C43", fontSize: 11 },
        },
      ],
      series: [
        {
          name: "Pangsa Volume Transaksi (%)",
          type: "bar",
          barMaxWidth: 36,
          itemStyle: { color: "#006BA2" },
          data: result.channels.map((c) => c.sharePct),
        },
        {
          name: "Skor Inklusi UMKM (0–100)",
          type: "line",
          yAxisIndex: 1,
          symbol: "circle",
          symbolSize: 7,
          lineStyle: { width: 2.2, color: "#146C43" },
          itemStyle: { color: "#146C43" },
          data: result.channels.map((c) => c.msmeReachIdx),
        },
      ],
    };
  }, [result.channels]);

  // Tab 2 Chart A: Holding Cap vs Liquidity Recycling Sweep
  const capRecycleOption = useMemo<echarts.EChartsCoreOption>(() => {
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
        data: capRecycleSweep.map((d) => `${d.cbdcHoldingCap} Jt`),
        axisLine: { lineStyle: { color: "#D6D1C7" } },
        axisLabel: { color: "#59554E", fontSize: 11 },
      },
      yAxis: [
        {
          type: "value",
          name: "Kapasitas Kredit",
          nameTextStyle: { color: "#59554E", fontSize: 10 },
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { color: "#59554E", fontSize: 11 },
        },
        {
          type: "value",
          name: "Migrasi CASA (%)",
          nameTextStyle: { color: "#B45309", fontSize: 10 },
          splitLine: { show: false },
          axisLabel: { color: "#B45309", fontSize: 11 },
        },
      ],
      series: [
        {
          name: "Kredit Bank (Daur Ulang BI 85%)",
          type: "line",
          smooth: true,
          lineStyle: { width: 2.5, color: "#146C43" },
          itemStyle: { color: "#146C43" },
          data: capRecycleSweep.map((d) => d.creditHighRecycleIdx),
        },
        {
          name: "Kredit Bank (Daur Ulang 15%)",
          type: "line",
          smooth: true,
          lineStyle: { width: 2.2, color: "#E3120B" },
          itemStyle: { color: "#E3120B" },
          data: capRecycleSweep.map((d) => d.creditLowRecycleIdx),
        },
        {
          name: "Migrasi Deposito (%)",
          type: "bar",
          yAxisIndex: 1,
          barMaxWidth: 18,
          itemStyle: { color: "rgba(180, 83, 9, 0.28)" },
          data: capRecycleSweep.map((d) => d.depositShiftPct),
        },
      ],
    };
  }, [capRecycleSweep]);

  // Tab 2 Chart B: CBDC Tiered Remuneration Rate vs Funding Spread
  const rateSpreadOption = useMemo<echarts.EChartsCoreOption>(() => {
    return {
      ...TERMINAL_CHART_BASE,
      legend: {
        top: 0,
        right: 0,
        itemWidth: 12,
        itemHeight: 8,
        textStyle: { fontSize: 10.5, color: "#3F3D39" },
      },
      grid: { top: 36, left: 48, right: 48, bottom: 24, containLabel: true },
      xAxis: {
        type: "category",
        data: rateSpreadSweep.map((d) => `${d.cbdcTieredRate.toFixed(1)}%`),
        axisLine: { lineStyle: { color: "#D6D1C7" } },
        axisLabel: { color: "#59554E", fontSize: 11 },
      },
      yAxis: [
        {
          type: "value",
          name: "Spread Dana (bps)",
          nameTextStyle: { color: "#E3120B", fontSize: 10 },
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { color: "#E3120B", fontSize: 11 },
        },
        {
          type: "value",
          name: "Kredit / Migrasi",
          nameTextStyle: { color: "#006BA2", fontSize: 10 },
          splitLine: { show: false },
          axisLabel: { color: "#006BA2", fontSize: 11 },
        },
      ],
      series: [
        {
          name: "Spread Biaya Pendanaan Bank (bps)",
          type: "line",
          smooth: true,
          lineStyle: { width: 2.5, color: "#E3120B" },
          itemStyle: { color: "#E3120B" },
          data: rateSpreadSweep.map((d) => d.bankFundingSpreadBps),
        },
        {
          name: "Kapasitas Kredit Bank",
          type: "line",
          yAxisIndex: 1,
          smooth: true,
          lineStyle: { width: 2.2, color: "#006BA2" },
          itemStyle: { color: "#006BA2" },
          data: rateSpreadSweep.map((d) => d.bankCreditCapacityIdx),
        },
      ],
    };
  }, [rateSpreadSweep]);

  // Tab 2 Chart C: Instant Rail Adoption & MDR Fee Sensitivity
  const instantMdrOption = useMemo<echarts.EChartsCoreOption>(() => {
    const isSav = instantMetric === "savings";
    return {
      ...TERMINAL_CHART_BASE,
      legend: {
        top: 0,
        right: 0,
        itemWidth: 12,
        itemHeight: 8,
        textStyle: { fontSize: 10.5, color: "#3F3D39" },
      },
      grid: { top: 36, left: 48, right: 20, bottom: 24, containLabel: true },
      xAxis: {
        type: "category",
        data: instantMdrSweep.map((d) => `${d.instantRailAdoption}%`),
        axisLine: { lineStyle: { color: "#D6D1C7" } },
        axisLabel: { color: "#59554E", fontSize: 11 },
      },
      yAxis: {
        type: "value",
        name: isSav ? "Hemat Biaya (% PDB)" : "Formalisasi UMKM (%)",
        nameTextStyle: { color: "#59554E", fontSize: 10 },
        splitLine: { lineStyle: { color: "#EDE9E0" } },
        axisLabel: { color: "#59554E", fontSize: 11 },
      },
      series: [
        {
          name: "Tarif MDR Rendah (0.15%)",
          type: "line",
          smooth: true,
          lineStyle: { width: 2.5, color: "#146C43" },
          itemStyle: { color: "#146C43" },
          data: instantMdrSweep.map((d) =>
            isSav ? d.savingsLowMdrPctGdp : d.msmeLowMdrPct
          ),
        },
        {
          name: "Tarif MDR Tinggi (1.80%)",
          type: "line",
          smooth: true,
          lineStyle: { width: 2.2, color: "#B45309" },
          itemStyle: { color: "#B45309" },
          data: instantMdrSweep.map((d) =>
            isSav ? d.savingsHighMdrPctGdp : d.msmeHighMdrPct
          ),
        },
      ],
    };
  }, [instantMdrSweep, instantMetric]);

  // Tab 3 Chart: Indonesia & Global Case Comparison
  const globalBenchmarkOption = useMemo<echarts.EChartsCoreOption>(() => {
    const labels = globalBenchmarks.map((b) => b.cs.shortLabel);
    const isAdopt = globalMode === "adoption_shift";
    return {
      ...TERMINAL_CHART_BASE,
      legend: {
        top: 0,
        right: 0,
        itemWidth: 12,
        itemHeight: 8,
        textStyle: { fontSize: 11, color: "#3F3D39" },
      },
      grid: { top: 38, left: 48, right: 20, bottom: 28, containLabel: true },
      xAxis: {
        type: "category",
        data: labels,
        axisLine: { lineStyle: { color: "#D6D1C7" } },
        axisLabel: { color: "#59554E", fontSize: 10.5, interval: 0, rotate: 12 },
      },
      yAxis: {
        type: "value",
        name: isAdopt ? "Persentase (%)" : "Skor / Hemat % PDB x10",
        nameTextStyle: { color: "#59554E", fontSize: 10 },
        splitLine: { lineStyle: { color: "#EDE9E0" } },
        axisLabel: { color: "#59554E", fontSize: 11 },
      },
      series: isAdopt
        ? [
            {
              name: "Adopsi Rel Instan (%)",
              type: "bar",
              barMaxWidth: 26,
              itemStyle: { color: "#006BA2" },
              data: globalBenchmarks.map(
                (b) => b.cs.defaultParams.instantRailAdoption
              ),
            },
            {
              name: "Migrasi Deposito ke CBDC (%)",
              type: "bar",
              barMaxWidth: 26,
              itemStyle: { color: "#E3120B" },
              data: globalBenchmarks.map((b) => b.sim.depositShiftToCbdcPct),
            },
          ]
        : [
            {
              name: "Formalisasi UMKM (%)",
              type: "bar",
              barMaxWidth: 26,
              itemStyle: { color: "#146C43" },
              data: globalBenchmarks.map((b) => b.sim.msmeFormalizationPct),
            },
            {
              name: "Skor Inklusi Pembayaran (0–100)",
              type: "bar",
              barMaxWidth: 26,
              itemStyle: { color: "#006BA2" },
              data: globalBenchmarks.map((b) => b.sim.inclusionScore),
            },
          ],
    };
  }, [globalBenchmarks, globalMode]);

  return (
    <section
      id="payment-cbdc-simulator"
      className="glass-bento p-5 space-y-5 scroll-mt-28"
    >
      {/* Header & Case Strip */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E6E2DA] pb-3.5">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#59554E]">
            <Coins className="h-3.5 w-3.5 text-[#006BA2]" aria-hidden="true" />
            <span>Model Kas Baumol–Tobin</span>
            <span aria-hidden="true">·</span>
            <span>Tiered CBDC Bindseil</span>
            <span aria-hidden="true">·</span>
            <span>Daur Ulang Likuiditas Brunnermeier–Niepelt</span>
          </div>
          <h2 className="mt-1 font-serif text-xl font-bold leading-snug text-[#121212]">
            Simulator Sistem Pembayaran, CBDC &amp; Likuiditas Digital
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[#59554E] max-w-4xl">
            Uji bagaimana batas kepemilikan Rupiah Digital (CBDC), suku bunga bertingkat, tarif MDR QRIS/BI-FAST, dan daur ulang likuiditas bank sentral memengaruhi formalisasi UMKM serta ketahanan dana pihak ketiga perbankan.
          </p>
        </div>

        <button
          type="button"
          onClick={handleReset}
          className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-[#D6D1C7] bg-white px-3 py-1.5 text-xs font-semibold text-[#121212] transition-colors duration-150 hover:border-[#E3120B] hover:text-[#E3120B]"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Reset Basis QRIS &amp; Garuda
        </button>
      </div>

      {/* Case Selector Strip */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="mr-1 text-[11px] font-semibold text-[#59554E]">
          Sistem &amp; Benchmark:
        </span>
        {PAYMENT_CASE_STUDIES.map((cs) => {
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
          title="Penghematan Biaya Transaksi"
          value={`${result.transactionSavingsPctGdp.toFixed(2)}% PDB`}
          deltaText={`Formalisasi UMKM: ${result.msmeFormalizationPct.toFixed(1)}%`}
          deltaTone={
            result.transactionSavingsPctGdp >= 1.3
              ? "positive"
              : result.transactionSavingsPctGdp >= 0.9
              ? "neutral"
              : "warning"
          }
          meta={[
            `Velositas Digital ${result.digitalVelocityIdx.toFixed(2)}x`,
            `Inklusi ${result.inclusionScore.toFixed(0)}/100`,
          ]}
        />
        <KpiCard
          title="Pergeseran Deposito ke CBDC"
          value={`${result.depositShiftToCbdcPct.toFixed(1)}% CASA`}
          deltaText={`Spread Dana: +${result.bankFundingSpreadBps.toFixed(0)} bps`}
          deltaTone={
            result.depositShiftToCbdcPct <= 11
              ? "positive"
              : result.depositShiftToCbdcPct <= 18
              ? "warning"
              : "negative"
          }
          meta={[
            `Cap Rp ${params.cbdcHoldingCap} Jt`,
            `Bunga CBDC ${params.cbdcTieredRate.toFixed(2)}%`,
          ]}
        />
        <KpiCard
          title="Kapasitas Kredit Perbankan"
          value={`${result.bankCreditCapacityIdx.toFixed(1)} / 100`}
          deltaText={`Daur Ulang BI: ${params.cbLiquidityRecycling}%`}
          deltaTone={
            result.bankCreditCapacityIdx >= 92
              ? "positive"
              : result.bankCreditCapacityIdx >= 84
              ? "neutral"
              : "negative"
          }
          meta={[
            `CASA ${params.bankCasaRate.toFixed(2)}%`,
            `Stres Bank ${params.bankingStressShock}%`,
          ]}
        />
        <KpiCard
          title="Status Keseimbangan Likuiditas"
          value={`${result.inclusionScore.toFixed(0)} / 100`}
          deltaText={result.liquidityStatus}
          deltaTone={statusTone(result.liquidityStatus)}
          meta={[
            `Offline 3T ${params.offlineResilience} pt`,
            `MDR ${params.merchantMdrFee.toFixed(2)}%`,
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
              <Sliders className="h-3.5 w-3.5 text-[#E3120B]" aria-hidden="true" />
              Prasetel Kebijakan CBDC &amp; Pembayaran
            </div>
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {PAYMENT_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  title={preset.description}
                  onClick={() => handleApplyPreset(preset.id)}
                  className="rounded border border-[#D6D1C7] bg-white px-2.5 py-2 text-left text-[11px] font-medium text-[#121212] transition-colors duration-150 hover:border-[#E3120B] hover:text-[#E3120B]"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {/* Group 1: Desain CBDC & Ketahanan Bank */}
          <div className="rounded-lg border border-[#D6D1C7] bg-white p-4 space-y-3">
            <div className="border-b border-[#EDE9E0] pb-2 text-xs font-semibold text-[#121212]">
              Desain CBDC &amp; Stabilitas Likuiditas Bank
            </div>
            {CBDC_DESIGN_SLIDERS.map((s) => (
              <div key={s.key} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <label
                    htmlFor={`payment-${s.key}`}
                    className="font-medium text-[#121212]"
                  >
                    {s.label}
                  </label>
                  <span className="font-mono-tabular shrink-0 font-bold text-[#E3120B]">
                    {params[s.key]} {s.unit}
                  </span>
                </div>
                <input
                  id={`payment-${s.key}`}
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
                  className="w-full accent-[#E3120B] cursor-pointer"
                />
                <p className="text-[10.5px] leading-snug text-[#59554E]">
                  {s.hint}
                </p>
              </div>
            ))}
          </div>

          {/* Group 2: Rel Pembayaran Instan & Inklusi 3T */}
          <div className="rounded-lg border border-[#D6D1C7] bg-white p-4 space-y-3">
            <div className="border-b border-[#EDE9E0] pb-2 text-xs font-semibold text-[#121212]">
              Rel Instan, Tarif MDR &amp; Jangkauan 3T
            </div>
            {PAYMENT_RAIL_SLIDERS.map((s) => (
              <div key={s.key} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <label
                    htmlFor={`payment-${s.key}`}
                    className="font-medium text-[#121212]"
                  >
                    {s.label}
                  </label>
                  <span className="font-mono-tabular shrink-0 font-bold text-[#006BA2]">
                    {params[s.key]} {s.unit}
                  </span>
                </div>
                <input
                  id={`payment-${s.key}`}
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
        </div>

        {/* RIGHT VISUAL STAGE */}
        <div className="space-y-4 lg:col-span-7">
          {/* Tab Switcher */}
          <div
            role="tablist"
            aria-label="Tab analisis simulator pembayaran dan CBDC"
            className="flex items-center gap-1 overflow-x-auto rounded-md border border-[#D6D1C7] bg-[#FAF8F5] p-1"
          >
            {[
              { id: "cycle" as const, label: "Siklus 12Q & Kanal Bayar", icon: Coins },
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
                Diagnosis Likuiditas Moneter ({activeCase.shortLabel})
              </span>
              <span
                className="font-mono-tabular font-bold"
                style={{ color: statusColor(result.liquidityStatus) }}
              >
                {result.liquidityStatus}
              </span>
            </div>
            <p className="text-xs leading-relaxed text-[#2C2A27]">
              {result.policySummary}
            </p>
          </div>

          {/* TAB 1: 12-QUARTER LIQUIDITY DYNAMICS & 4 CHANNELS */}
          {activeTab === "cycle" && (
            <div className="space-y-4">
              <ChartContainer
                title="Dinamika 12 Kuartal — Migrasi Deposito & Pasokan Kredit Bank"
                subtitle="Membandingkan ketahanan kredit perbankan berbatas kepemilikan vs skenario tanpa batas"
                option={cycleChartOption}
                height={265}
                rightSlot={
                  <div className="flex items-center gap-1 rounded border border-[#D6D1C7] bg-[#FAF8F5] p-0.5">
                    <button
                      type="button"
                      onClick={() => setCycleMode("credit_shift")}
                      className={`whitespace-nowrap shrink-0 rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                        cycleMode === "credit_shift"
                          ? "bg-[#121212] text-white"
                          : "text-[#3F3D39] hover:text-[#121212]"
                      }`}
                    >
                      Kredit &amp; Migrasi
                    </button>
                    <button
                      type="button"
                      onClick={() => setCycleMode("velocity")}
                      className={`whitespace-nowrap shrink-0 rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                        cycleMode === "velocity"
                          ? "bg-[#121212] text-white"
                          : "text-[#3F3D39] hover:text-[#121212]"
                      }`}
                    >
                      Velositas Digital
                    </button>
                  </div>
                }
              />

              <ChartContainer
                title="Alokasi Pangsa Transaksi & Inklusi UMKM per Kanal Pembayaran"
                subtitle="Pergeseran pangsa dari tunai dan kartu konvensional menuju rel instan dan CBDC ritel"
                option={channelChartOption}
                height={265}
              />

              {/* 4-Channel Tabular Summary */}
              <div className="overflow-x-auto rounded-lg border border-[#D6D1C7] bg-white">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E6E2DA] bg-[#FAF8F5] text-[11px] font-semibold text-[#59554E]">
                    <tr>
                      <th className="px-3 py-2">Kanal Pembayaran</th>
                      <th className="px-3 py-2 text-right">Pangsa Volume</th>
                      <th className="px-3 py-2 text-right">Biaya Rata-Rata</th>
                      <th className="px-3 py-2 text-right">Waktu Setelmen</th>
                      <th className="px-3 py-2 text-right">Skor UMKM</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EDE9E0]">
                    {result.channels.map((ch) => (
                      <tr key={ch.channelId} className="hover:bg-[#FAF8F5]/70">
                        <td className="px-3 py-2">
                          <div className="font-semibold text-[#121212]">
                            {ch.label}
                          </div>
                          <div className="text-[11px] text-[#59554E]">
                            {ch.examples}
                          </div>
                        </td>
                        <td className="font-mono-tabular px-3 py-2 text-right font-bold text-[#006BA2]">
                          {ch.sharePct.toFixed(1)}%
                        </td>
                        <td className="font-mono-tabular px-3 py-2 text-right text-[#B45309]">
                          {ch.avgFeePct.toFixed(2)}%
                        </td>
                        <td className="px-3 py-2 text-right text-[#3F3D39]">
                          {ch.settlementTime}
                        </td>
                        <td className="font-mono-tabular px-3 py-2 text-right font-semibold text-[#146C43]">
                          {ch.msmeReachIdx.toFixed(0)}/100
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
                title="Sensitivitas 1 — Batas Kepemilikan CBDC (2–50 Jt) & Daur Ulang Likuiditas"
                subtitle="Plafon rendah menahan migrasi CASA, sementara daur ulang likuiditas BI (85%) melindungi kapasitas kredit"
                option={capRecycleOption}
                height={250}
              />

              <ChartContainer
                title="Sensitivitas 2 — Dampak Bunga CBDC (0%–4.0%) pada Biaya Dana Bank"
                subtitle="Kenaikan imbal hasil CBDC melampaui bunga CASA mendorong lonjakan spread pendanaan bank"
                option={rateSpreadOption}
                height={240}
              />

              <ChartContainer
                title="Sensitivitas 3 — Ekspansi Rel Instan & Pengaruh Tarif MDR"
                subtitle="Membandingkan formalisasi UMKM dan penghematan biaya PDB pada MDR rendah (0.15%) vs tinggi (1.80%)"
                option={instantMdrOption}
                height={240}
                rightSlot={
                  <div className="flex items-center gap-1 rounded border border-[#D6D1C7] bg-[#FAF8F5] p-0.5">
                    <button
                      type="button"
                      onClick={() => setInstantMetric("savings")}
                      className={`whitespace-nowrap shrink-0 rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                        instantMetric === "savings"
                          ? "bg-[#121212] text-white"
                          : "text-[#3F3D39] hover:text-[#121212]"
                      }`}
                    >
                      Hemat % PDB
                    </button>
                    <button
                      type="button"
                      onClick={() => setInstantMetric("msme")}
                      className={`whitespace-nowrap shrink-0 rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                        instantMetric === "msme"
                          ? "bg-[#121212] text-white"
                          : "text-[#3F3D39] hover:text-[#121212]"
                      }`}
                    >
                      Formalisasi UMKM
                    </button>
                  </div>
                }
              />
            </div>
          )}

          {/* TAB 3: INDONESIA & GLOBAL CASE STUDIES */}
          {activeTab === "cases" && (
            <div className="space-y-4">
              <ChartContainer
                title="Perbandingan Lintas Negara — QRIS/Garuda vs Pix, e-CNY, UPI, e-Krona & Sand Dollar"
                subtitle="Bandingkan adopsi rel instan, migrasi deposito bank, formalisasi UMKM, dan skor inklusi digital"
                option={globalBenchmarkOption}
                height={265}
                rightSlot={
                  <div className="flex items-center gap-1 rounded border border-[#D6D1C7] bg-[#FAF8F5] p-0.5">
                    <button
                      type="button"
                      onClick={() => setGlobalMode("adoption_shift")}
                      className={`whitespace-nowrap shrink-0 rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                        globalMode === "adoption_shift"
                          ? "bg-[#121212] text-white"
                          : "text-[#3F3D39] hover:text-[#121212]"
                      }`}
                    >
                      Adopsi vs Migrasi
                    </button>
                    <button
                      type="button"
                      onClick={() => setGlobalMode("savings_inclusion")}
                      className={`whitespace-nowrap shrink-0 rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                        globalMode === "savings_inclusion"
                          ? "bg-[#121212] text-white"
                          : "text-[#3F3D39] hover:text-[#121212]"
                      }`}
                    >
                      UMKM vs Inklusi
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
                        ? "border-[#006BA2] bg-[#F8FBFE]"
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
                      <span>Hemat: {sim.transactionSavingsPctGdp.toFixed(2)}% PDB</span>
                      <span>Migrasi: {sim.depositShiftToCbdcPct.toFixed(1)}%</span>
                      <span>Kredit: {sim.bankCreditCapacityIdx.toFixed(0)}</span>
                      <span>Inklusi: {sim.inclusionScore.toFixed(0)}</span>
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
                      Simpan Skenario Pembayaran &amp; CBDC (Maks. 6 Slot)
                    </h3>
                    <p className="text-[11px] text-[#59554E]">
                      Simpan konfigurasi batas dompet, MDR, dan likuiditas bank sentral di browser untuk dibandingkan.
                    </p>
                  </div>
                  {savedScenarios.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setSavedScenarios(clearPaymentScenarios());
                        setStatusNotice({
                          text: "Semua skenario CBDC tersimpan telah dihapus.",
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
                    placeholder="Contoh: Garuda Cap 10 Jt + Daur Ulang 80%"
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
                  Belum ada skenario pembayaran &amp; CBDC tersimpan. Sesuaikan slider di kiri lalu simpan skenario Anda di sini.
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
                              {sc.caseLabel} · {sc.liquidityStatus}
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
                                setSavedScenarios(deletePaymentScenario(sc.id))
                              }
                              className="rounded border border-[#D6D1C7] bg-white p-1 text-[#59554E] hover:border-[#B91C1C] hover:text-[#B91C1C]"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>

                        <div className="font-mono-tabular flex flex-wrap items-center gap-3 text-[11px] text-[#3F3D39]">
                          <span>Hemat: {sc.transactionSavingsPctGdp.toFixed(2)}% PDB</span>
                          <span>Migrasi: {sc.depositShiftToCbdcPct.toFixed(1)}%</span>
                          <span>Kredit: {sc.bankCreditCapacityIdx.toFixed(0)}</span>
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
                          <th className="px-3 py-2 text-right">Hemat % PDB</th>
                          <th className="px-3 py-2 text-right">Migrasi CASA</th>
                          <th className="px-3 py-2 text-right">Kredit Bank</th>
                          <th className="px-3 py-2 text-right">UMKM Formal</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EDE9E0]">
                        {savedScenarios.map((sc) => (
                          <tr key={`tbl-${sc.id}`}>
                            <td className="px-3 py-2 font-semibold text-[#121212]">
                              {sc.name}
                            </td>
                            <td className="font-mono-tabular px-3 py-2 text-right">
                              {sc.transactionSavingsPctGdp.toFixed(2)}%
                            </td>
                            <td className="font-mono-tabular px-3 py-2 text-right">
                              {sc.depositShiftToCbdcPct.toFixed(1)}%
                            </td>
                            <td className="font-mono-tabular px-3 py-2 text-right font-bold">
                              {sc.bankCreditCapacityIdx.toFixed(1)}
                            </td>
                            <td className="font-mono-tabular px-3 py-2 text-right">
                              {sc.msmeFormalizationPct.toFixed(1)}%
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
