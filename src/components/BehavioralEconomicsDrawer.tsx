import { useEffect, useMemo, useState } from "react";
import * as echarts from "echarts";
import {
  Brain,
  CheckCircle2,
  Clock,
  FlaskConical,
  RotateCcw,
  TrendingUp,
  UserCheck,
  X,
} from "lucide-react";
import { ChartContainer, TERMINAL_CHART_BASE } from "./ChartContainer";
import {
  analyzeTimeInconsistency,
  BehavioralTabId,
  BIAS_EXPERIMENTS,
  buildProbabilityWeightSeries,
  buildProspectValueSeries,
  computeProfileSummary,
  DEFAULT_DISCOUNT_PARAMS,
  DEFAULT_PROSPECT_PARAMS,
  DiscountParams,
  evaluateGamble,
  getBehavioralContextForTheory,
  loadBehavioralProfile,
  ProspectParams,
  saveBehavioralProfile,
} from "../engines/behavioralEconomicsEngine";
import { EconomicTheoryEntry } from "../lib/economicTheoriesTypes";

interface BehavioralEconomicsDrawerProps {
  activeTheory: EconomicTheoryEntry;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function BehavioralEconomicsDrawer({
  activeTheory,
  open,
  onOpenChange,
}: BehavioralEconomicsDrawerProps) {
  const initialProfile = useMemo(() => loadBehavioralProfile(), []);

  const [activeTab, setActiveTab] = useState<BehavioralTabId>("prospect");
  const [prospectParams, setProspectParams] = useState<ProspectParams>(
    initialProfile.prospectParams
  );
  const [discountParams, setDiscountParams] = useState<DiscountParams>(
    initialProfile.discountParams
  );
  const [completedChoices, setCompletedChoices] = useState<Record<string, string>>(
    initialProfile.completedChoices
  );
  const [activeExperimentId, setActiveExperimentId] = useState<string>(
    BIAS_EXPERIMENTS[0].id
  );

  // Persist changes locally in browser storage
  useEffect(() => {
    saveBehavioralProfile({
      completedChoices,
      prospectParams,
      discountParams,
      updatedAt: new Date().toISOString(),
    });
  }, [completedChoices, prospectParams, discountParams]);

  // Escape key closes drawer
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onOpenChange(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onOpenChange]);

  const contextInsight = useMemo(
    () => getBehavioralContextForTheory(activeTheory),
    [activeTheory]
  );

  const profileSummary = useMemo(
    () => computeProfileSummary(completedChoices),
    [completedChoices]
  );

  // Prospect Theory calculations
  const valueSeries = useMemo(
    () => buildProspectValueSeries(prospectParams),
    [prospectParams]
  );
  const weightSeries = useMemo(
    () => buildProbabilityWeightSeries(prospectParams.gamma),
    [prospectParams.gamma]
  );
  const gambleTest = useMemo(
    () => evaluateGamble(120, 100, 0.5, prospectParams),
    [prospectParams]
  );

  // Time inconsistency calculations
  const timeAnalysis = useMemo(
    () => analyzeTimeInconsistency(discountParams),
    [discountParams]
  );

  const activeExperiment =
    BIAS_EXPERIMENTS.find((e) => e.id === activeExperimentId) ?? BIAS_EXPERIMENTS[0];
  const activeChoiceId = completedChoices[activeExperiment.id] ?? null;
  const activeChoice = activeExperiment.choices.find((c) => c.id === activeChoiceId) ?? null;

  // Prospect Value S-curve option
  const valueChartOption = useMemo<echarts.EChartsCoreOption>(
    () => ({
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { fontSize: 10, color: "#4A4640" } },
      grid: { top: 32, left: 42, right: 18, bottom: 26, containLabel: true },
      xAxis: {
        type: "category",
        name: "Untung/Rugi",
        nameLocation: "middle",
        nameGap: 18,
        data: valueSeries.xValues.map(String),
        axisLabel: { fontSize: 9, color: "#59554E" },
      },
      yAxis: {
        type: "value",
        name: "Nilai v(x)",
        splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
      },
      series: [
        {
          name: "Rasional (Linear EU)",
          type: "line",
          data: valueSeries.rationalValues,
          showSymbol: false,
          lineStyle: { width: 1.5, color: "#A8A29E", type: "dashed" },
          itemStyle: { color: "#A8A29E" },
        },
        {
          name: "Prospect Theory v(x)",
          type: "line",
          smooth: true,
          data: valueSeries.subjectiveValues,
          showSymbol: false,
          lineStyle: { width: 2.8, color: "#E3120B" },
          itemStyle: { color: "#E3120B" },
        },
      ],
    }),
    [valueSeries]
  );

  // Probability weighting chart option
  const weightChartOption = useMemo<echarts.EChartsCoreOption>(
    () => ({
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { fontSize: 10, color: "#4A4640" } },
      grid: { top: 32, left: 40, right: 18, bottom: 24, containLabel: true },
      xAxis: {
        type: "category",
        data: weightSeries.probs.map((p) => `${Math.round(p * 100)}%`),
        axisLabel: { fontSize: 9, color: "#59554E", interval: 3 },
      },
      yAxis: {
        type: "value",
        min: 0,
        max: 1,
        axisLabel: { fontSize: 9, formatter: (v: number) => `${Math.round(v * 100)}%` },
        splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
      },
      series: [
        {
          name: "Objektif (p)",
          type: "line",
          data: weightSeries.rational,
          showSymbol: false,
          lineStyle: { width: 1.5, color: "#A8A29E", type: "dashed" },
          itemStyle: { color: "#A8A29E" },
        },
        {
          name: "Bobot Subjektif w(p)",
          type: "line",
          smooth: true,
          data: weightSeries.weighted,
          showSymbol: false,
          lineStyle: { width: 2.5, color: "#006BA2" },
          itemStyle: { color: "#006BA2" },
        },
      ],
    }),
    [weightSeries]
  );

  // Hyperbolic Discounting chart
  const discountChartOption = useMemo<echarts.EChartsCoreOption>(
    () => ({
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { fontSize: 10, color: "#4A4640" } },
      grid: { top: 32, left: 38, right: 16, bottom: 24, containLabel: true },
      xAxis: {
        type: "category",
        data: timeAnalysis.periods.map((p) => `T${p}`),
        axisLabel: { fontSize: 9, color: "#59554E" },
      },
      yAxis: {
        type: "value",
        min: 0,
        max: 1,
        splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
      },
      series: [
        {
          name: "Eksponensial (Rasional)",
          type: "line",
          smooth: true,
          data: timeAnalysis.rationalFactors,
          showSymbol: false,
          lineStyle: { width: 2, color: "#006BA2", type: "dashed" },
          itemStyle: { color: "#006BA2" },
        },
        {
          name: "Hiperbolik (β·δᵏ)",
          type: "line",
          smooth: true,
          data: timeAnalysis.hyperbolicFactors,
          showSymbol: true,
          symbolSize: 5,
          lineStyle: { width: 2.8, color: "#E3120B" },
          itemStyle: { color: "#E3120B" },
        },
      ],
    }),
    [timeAnalysis]
  );

  // DPLK / Save More Tomorrow savings projection
  const savingsChartOption = useMemo<echarts.EChartsCoreOption>(
    () => ({
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { fontSize: 9.5, color: "#4A4640" } },
      grid: { top: 32, left: 42, right: 16, bottom: 24, containLabel: true },
      xAxis: {
        type: "category",
        data: timeAnalysis.savingsProjection.map((s) => `Th${s.year}`),
        axisLabel: { fontSize: 9, color: "#59554E" },
      },
      yAxis: {
        type: "value",
        name: "Jt Rp",
        splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
      },
      series: [
        {
          name: "Opt-In Manual",
          type: "line",
          data: timeAnalysis.savingsProjection.map((s) => s.optIn),
          lineStyle: { width: 2, color: "#59554E", type: "dashed" },
          itemStyle: { color: "#59554E" },
          showSymbol: false,
        },
        {
          name: "Auto-Enroll (5%)",
          type: "line",
          data: timeAnalysis.savingsProjection.map((s) => s.autoEnroll),
          lineStyle: { width: 2.5, color: "#006BA2" },
          itemStyle: { color: "#006BA2" },
          showSymbol: false,
        },
        {
          name: "Save More Tomorrow",
          type: "line",
          data: timeAnalysis.savingsProjection.map((s) => s.smartEscalation),
          lineStyle: { width: 2.8, color: "#146C43" },
          itemStyle: { color: "#146C43" },
          showSymbol: false,
        },
      ],
    }),
    [timeAnalysis.savingsProjection]
  );

  const handleResetAll = () => {
    setCompletedChoices({});
    setProspectParams({ ...DEFAULT_PROSPECT_PARAMS });
    setDiscountParams({ ...DEFAULT_DISCOUNT_PARAMS });
  };

  const finalYearSave =
    timeAnalysis.savingsProjection[timeAnalysis.savingsProjection.length - 1];

  return (
    <>
      {/* Unobtrusive Floating Launcher Button */}
      {!open && (
        <button
          type="button"
          onClick={() => onOpenChange(true)}
          aria-label="Buka Laboratorium Ekonomi Perilaku dan Bias Kognitif"
          className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 rounded-lg border border-[#121212] bg-[#121212] px-4 py-2.5 text-xs font-semibold text-white shadow-lg transition-transform duration-150 hover:-translate-y-0.5 hover:bg-[#E3120B] hover:border-[#E3120B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E3120B]"
        >
          <Brain className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="whitespace-nowrap">Lab Bias Perilaku</span>
          <span className="font-mono-tabular text-[11px] text-[#FDE68A]">
            {profileSummary.completedCount}/{profileSummary.totalCount}
          </span>
        </button>
      )}

      {/* Compact Floating Slide-Over Study Drawer */}
      {open && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-[#121212]/30 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-label="Laboratorium Ekonomi Perilaku dan Bias Kognitif"
          onClick={(e) => {
            if (e.target === e.currentTarget) onOpenChange(false);
          }}
        >
          <aside className="flex h-full w-full max-w-[480px] flex-col border-l border-[#D6D1C7] bg-[#FAF8F5] shadow-2xl">
            {/* Drawer Header */}
            <div className="flex items-start justify-between gap-3 border-b border-[#D6D1C7] bg-white px-4 py-3.5">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-[10px] font-semibold text-[#59554E]">
                  <span>Ekonomi Perilaku &amp; Bias Kognitif</span>
                  <span aria-hidden="true">·</span>
                  <span>JEL D90–D91</span>
                </div>
                <h3 className="mt-0.5 font-serif text-base font-bold leading-snug text-[#121212]">
                  Floating Study Lab
                </h3>
              </div>
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                aria-label="Tutup panel Lab Bias Perilaku"
                className="rounded-md border border-[#D6D1C7] bg-white p-1.5 text-[#59554E] transition-colors hover:border-[#E3120B] hover:text-[#E3120B]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Active Theory Contextual Link Banner */}
            <div className="border-b border-[#E6E2DA] bg-[#FFFBEB] px-4 py-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate font-semibold text-[#92400E]">
                  Konteks Teori Aktif: {activeTheory.titleId}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab(contextInsight.recommendedTab);
                    setActiveExperimentId(contextInsight.recommendedExperimentId);
                  }}
                  className="shrink-0 font-semibold text-[#006BA2] underline hover:text-[#E3120B] whitespace-nowrap"
                >
                  Uji Biasnya
                </button>
              </div>
              <p className="mt-0.5 text-[11px] leading-snug text-[#78350F]">
                <strong>{contextInsight.headline}:</strong> {contextInsight.critique}
              </p>
            </div>

            {/* Tab Bar */}
            <div
              role="tablist"
              aria-label="Tab laboratorium perilaku"
              className="grid grid-cols-4 gap-1 border-b border-[#D6D1C7] bg-white px-3 py-2"
            >
              {(
                [
                  { id: "prospect", label: "Prospek", icon: TrendingUp },
                  { id: "time", label: "Bias Waktu", icon: Clock },
                  { id: "experiments", label: "Eksperimen", icon: FlaskConical },
                  { id: "profile", label: "Profil", icon: UserCheck },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const selected = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    role="tab"
                    type="button"
                    aria-selected={selected}
                    onClick={() => setActiveTab(tab.id)}
                    className={`inline-flex items-center justify-center gap-1 rounded-md px-2 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                      selected
                        ? "bg-[#E3120B] text-white"
                        : "text-[#3F3D39] hover:bg-[#EDE9E0]"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
              {/* TAB 1: PROSPECT THEORY */}
              {activeTab === "prospect" && (
                <div className="space-y-4">
                  <div className="space-y-2.5 rounded-lg border border-[#D6D1C7] bg-white p-3.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-serif font-bold text-[#121212]">
                        Parameter Prospect Theory
                      </span>
                      <button
                        type="button"
                        onClick={() => setProspectParams({ ...DEFAULT_PROSPECT_PARAMS })}
                        className="text-[11px] font-semibold text-[#006BA2] hover:text-[#E3120B]"
                      >
                        Reset Default
                      </button>
                    </div>

                    <div>
                      <div className="flex justify-between">
                        <label htmlFor="pt-lambda" className="font-medium text-[#121212]">
                          Koefisien Loss Aversion (λ)
                        </label>
                        <span className="font-mono-tabular font-bold text-[#E3120B]">
                          {prospectParams.lambda.toFixed(2)}×
                        </span>
                      </div>
                      <input
                        id="pt-lambda"
                        type="range"
                        min={1.0}
                        max={4.0}
                        step={0.05}
                        value={prospectParams.lambda}
                        onChange={(e) =>
                          setProspectParams((p) => ({ ...p, lambda: Number(e.target.value) }))
                        }
                        className="w-full accent-[#E3120B]"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <div className="flex justify-between">
                          <label htmlFor="pt-alpha" className="text-[11px] text-[#3F3D39]">
                            Kepekaan Untung (α)
                          </label>
                          <span className="font-mono-tabular font-bold text-[#121212]">
                            {prospectParams.alpha.toFixed(2)}
                          </span>
                        </div>
                        <input
                          id="pt-alpha"
                          type="range"
                          min={0.4}
                          max={1.0}
                          step={0.02}
                          value={prospectParams.alpha}
                          onChange={(e) =>
                            setProspectParams((p) => ({ ...p, alpha: Number(e.target.value) }))
                          }
                          className="w-full accent-[#121212]"
                        />
                      </div>
                      <div>
                        <div className="flex justify-between">
                          <label htmlFor="pt-gamma" className="text-[11px] text-[#3F3D39]">
                            Distorsi Peluang (γ)
                          </label>
                          <span className="font-mono-tabular font-bold text-[#006BA2]">
                            {prospectParams.gamma.toFixed(2)}
                          </span>
                        </div>
                        <input
                          id="pt-gamma"
                          type="range"
                          min={0.35}
                          max={1.0}
                          step={0.05}
                          value={prospectParams.gamma}
                          onChange={(e) =>
                            setProspectParams((p) => ({ ...p, gamma: Number(e.target.value) }))
                          }
                          className="w-full accent-[#006BA2]"
                        />
                      </div>
                    </div>

                    {/* Gamble Paradox Check */}
                    <div className="border-t border-[#EDE9E0] pt-2.5 text-[11px] space-y-1">
                      <div className="font-semibold text-[#121212]">
                        Uji Taruhan 50/50: Menang +120 jt atau Rugi −100 jt
                      </div>
                      <div className="flex items-center justify-between">
                        <span>Nilai Harapan Rasional (EV):</span>
                        <span className="font-mono-tabular font-bold text-[#146C43]">
                          +{gambleTest.expectedValue} jt (Terima)
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span>Nilai Subjektif Prospect Theory:</span>
                        <span
                          className={`font-mono-tabular font-bold ${
                            gambleTest.wouldAcceptBehavioral ? "text-[#146C43]" : "text-[#B91C1C]"
                          }`}
                        >
                          {gambleTest.subjectiveNet} ({gambleTest.wouldAcceptBehavioral ? "Terima" : "Tolak"})
                        </span>
                      </div>
                    </div>
                  </div>

                  <ChartContainer
                    title="Kurva Nilai S-Shape (Kahneman & Tversky)"
                    subtitle={`Rasio rasa sakit rugi vs untung: ${valueSeries.lossAversionRatioAt100}×`}
                    option={valueChartOption}
                    height={200}
                  />

                  <ChartContainer
                    title="Kurva Pembobotan Probabilitas w(p)"
                    subtitle={`Peluang kecil 10% dirasakan seperti ${Math.round((0.1 + weightSeries.overweightAt10Pct) * 100)}%`}
                    option={weightChartOption}
                    height={190}
                  />
                </div>
              )}

              {/* TAB 2: TIME INCONSISTENCY (BETA-DELTA) */}
              {activeTab === "time" && (
                <div className="space-y-4">
                  <div className="space-y-2.5 rounded-lg border border-[#D6D1C7] bg-white p-3.5 text-xs">
                    <div className="font-serif font-bold text-[#121212]">
                      Model Kuasi-Hiperbolik (β–δ) Laibson
                    </div>
                    <div>
                      <div className="flex justify-between">
                        <label htmlFor="td-beta" className="font-medium text-[#121212]">
                          Bias Waktu Kini (β)
                        </label>
                        <span className="font-mono-tabular font-bold text-[#E3120B]">
                          {discountParams.beta.toFixed(2)}{" "}
                          {discountParams.beta >= 0.99 ? "(Rasional)" : "(Impulsif)"}
                        </span>
                      </div>
                      <input
                        id="td-beta"
                        type="range"
                        min={0.4}
                        max={1.0}
                        step={0.02}
                        value={discountParams.beta}
                        onChange={(e) =>
                          setDiscountParams((p) => ({ ...p, beta: Number(e.target.value) }))
                        }
                        className="w-full accent-[#E3120B]"
                      />
                    </div>

                    <div>
                      <div className="flex justify-between">
                        <label htmlFor="td-delta" className="font-medium text-[#121212]">
                          Kesabaran Jangka Panjang (δ)
                        </label>
                        <span className="font-mono-tabular font-bold text-[#006BA2]">
                          {discountParams.delta.toFixed(2)}
                        </span>
                      </div>
                      <input
                        id="td-delta"
                        type="range"
                        min={0.75}
                        max={0.99}
                        step={0.01}
                        value={discountParams.delta}
                        onChange={(e) =>
                          setDiscountParams((p) => ({ ...p, delta: Number(e.target.value) }))
                        }
                        className="w-full accent-[#006BA2]"
                      />
                    </div>

                    {/* Preference Reversal Diagnostic */}
                    <div
                      className={`rounded-md border p-2.5 text-[11px] ${
                        timeAnalysis.hasPreferenceReversal
                          ? "border-[#E3120B]/30 bg-[#FEF2F2] text-[#991B1B]"
                          : "border-[#146C43]/30 bg-[#ECFDF3] text-[#14532D]"
                      }`}
                    >
                      <div className="font-bold">
                        {timeAnalysis.hasPreferenceReversal
                          ? "Terdeteksi Pembalikan Preferensi (Time Inconsistency)"
                          : "Preferensi Konsisten Antar-Waktu"}
                      </div>
                      <p className="mt-0.5 leading-snug">
                        Hari ini: {discountParams.smallerSooner} jt sekarang vs {discountParams.largerLater} jt nanti (nilai kini{" "}
                        {timeAnalysis.valueLLToday}) →{" "}
                        <strong>{timeAnalysis.prefersSSToday ? "Pilih Sekarang" : "Pilih Nanti"}</strong>. Di masa depan (T4 vs T5):{" "}
                        <strong>{timeAnalysis.prefersLLInFuture ? "Berencana Menunggu" : "Tetap Cepat"}</strong>.
                      </p>
                    </div>
                  </div>

                  <ChartContainer
                    title="Faktor Diskonto: Rasional vs Hiperbolik"
                    subtitle="Penurunan tajam di T0→T1 menjelaskan dorongan konsumsi instan"
                    option={discountChartOption}
                    height={190}
                  />

                  <ChartContainer
                    title="Simulasi DPLK/JHT Indonesia vs Save More Tomorrow"
                    subtitle={`Saldo tahun ke-10 (gaji Rp8 jt/bln, imbal hasil 6,5%): Opt-In Rp${finalYearSave.optIn} jt vs SMarT Rp${finalYearSave.smartEscalation} jt`}
                    option={savingsChartOption}
                    height={200}
                  />
                </div>
              )}

              {/* TAB 3: INTERACTIVE BIAS EXPERIMENTS */}
              {activeTab === "experiments" && (
                <div className="space-y-3.5">
                  <div className="flex flex-wrap gap-1.5">
                    {BIAS_EXPERIMENTS.map((exp, idx) => {
                      const done = Boolean(completedChoices[exp.id]);
                      const selected = exp.id === activeExperiment.id;
                      return (
                        <button
                          key={exp.id}
                          type="button"
                          onClick={() => setActiveExperimentId(exp.id)}
                          className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                            selected
                              ? "bg-[#121212] text-white"
                              : done
                              ? "border border-[#146C43]/40 bg-[#ECFDF3] text-[#146C43]"
                              : "border border-[#D6D1C7] bg-white text-[#59554E] hover:border-[#121212]"
                          }`}
                        >
                          {idx + 1}. {exp.biasName.split(" ")[0]}
                        </button>
                      );
                    })}
                  </div>

                  <div className="space-y-3 rounded-lg border border-[#D6D1C7] bg-white p-4">
                    <div>
                      <div className="text-[10px] font-semibold text-[#59554E]">
                        {activeExperiment.economist} ({activeExperiment.year})
                      </div>
                      <h4 className="mt-0.5 font-serif text-base font-bold text-[#121212]">
                        {activeExperiment.biasName}
                      </h4>
                    </div>

                    <p className="text-xs leading-relaxed text-[#3F3D39]">
                      {activeExperiment.prompt}
                    </p>

                    <div className="space-y-2">
                      {activeExperiment.choices.map((choice) => {
                        const isPicked = activeChoiceId === choice.id;
                        return (
                          <button
                            key={choice.id}
                            type="button"
                            onClick={() =>
                              setCompletedChoices((prev) => ({
                                ...prev,
                                [activeExperiment.id]: choice.id,
                              }))
                            }
                            className={`w-full rounded-lg border p-3 text-left text-xs transition-colors ${
                              isPicked
                                ? choice.isBiasedChoice
                                  ? "border-[#B45309] bg-[#FFFBEB]"
                                  : "border-[#146C43] bg-[#ECFDF3]"
                                : "border-[#D6D1C7] bg-[#FAF8F4] hover:border-[#121212]"
                            }`}
                          >
                            <div className="font-semibold text-[#121212]">
                              {choice.label}
                            </div>
                            <div className="mt-0.5 text-[11px] text-[#59554E]">
                              {choice.detail}
                            </div>
                            {isPicked && (
                              <div className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-bold text-[#121212]">
                                <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                                Pilihan Anda · {choice.archetypeTag}
                              </div>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {/* Revealed Indonesian Policy & Global Benchmark Analysis */}
                    {activeChoice && (
                      <div className="space-y-2.5 border-t border-[#E6E2DA] pt-3 text-xs">
                        <div className="font-bold text-[#E3120B]">
                          {activeExperiment.revealHeadline}
                        </div>
                        <div className="text-[11px] leading-relaxed text-[#3F3D39]">
                          <strong className="text-[#121212]">Konteks Kebijakan RI:</strong>{" "}
                          {activeExperiment.indonesiaContext}
                        </div>
                        <div className="text-[11px] leading-relaxed text-[#3F3D39]">
                          <strong className="text-[#121212]">Benchmark Global:</strong>{" "}
                          {activeExperiment.globalBenchmark}
                        </div>
                        <div className="rounded-md border border-[#146C43]/30 bg-[#ECFDF3] p-2.5 text-[11px] text-[#14532D]">
                          <strong>Solusi Nudge:</strong> {activeExperiment.nudgeRemedy}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 4: PERSONAL LOCAL PROFILE */}
              {activeTab === "profile" && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div className="rounded-lg border border-[#D6D1C7] bg-white p-3">
                      <div className="text-[10px] text-[#59554E]">Eksperimen Selesai</div>
                      <div className="font-mono-tabular mt-0.5 text-xl font-bold text-[#121212]">
                        {profileSummary.completedCount} / {profileSummary.totalCount}
                      </div>
                    </div>
                    <div className="rounded-lg border border-[#D6D1C7] bg-white p-3">
                      <div className="text-[10px] text-[#59554E]">Kecenderungan Bias</div>
                      <div className="font-mono-tabular mt-0.5 text-xl font-bold text-[#E3120B]">
                        {profileSummary.biasRatePct}%
                      </div>
                    </div>
                  </div>

                  <div className="rounded-lg border border-[#D6D1C7] bg-white p-3.5 text-xs space-y-1.5">
                    <div className="text-[11px] font-semibold text-[#59554E]">
                      Profil Keputusan Lokal Anda
                    </div>
                    <div className="font-serif text-base font-bold text-[#121212]">
                      {profileSummary.classification}
                    </div>
                    <p className="text-[11px] text-[#59554E]">
                      Tersimpan otomatis di penyimpanan lokal browser Anda. Parameter aktif: λ={prospectParams.lambda.toFixed(2)}, β={discountParams.beta.toFixed(2)}, δ={discountParams.delta.toFixed(2)}.
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <div className="text-xs font-semibold text-[#121212]">
                      Riwayat Eksperimen
                    </div>
                    {BIAS_EXPERIMENTS.map((exp) => {
                      const cid = completedChoices[exp.id];
                      const chosen = exp.choices.find((c) => c.id === cid);
                      return (
                        <button
                          key={exp.id}
                          type="button"
                          onClick={() => {
                            setActiveExperimentId(exp.id);
                            setActiveTab("experiments");
                          }}
                          className="flex w-full items-center justify-between gap-2 rounded-md border border-[#E6E2DA] bg-white px-3 py-2 text-left text-xs hover:border-[#121212]"
                        >
                          <span className="truncate font-medium text-[#121212]">
                            {exp.biasName}
                          </span>
                          <span
                            className={`shrink-0 text-[10px] font-semibold ${
                              !chosen
                                ? "text-[#9E978A]"
                                : chosen.isBiasedChoice
                                ? "text-[#B45309]"
                                : "text-[#146C43]"
                            }`}
                          >
                            {chosen ? chosen.archetypeTag : "Belum diuji"}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={handleResetAll}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-[#D6D1C7] bg-white px-3 py-2 text-xs font-semibold text-[#B91C1C] hover:border-[#B91C1C] hover:bg-[#FEF2F2]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    Reset Semua Progres &amp; Parameter Lokal
                  </button>
                </div>
              )}
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
