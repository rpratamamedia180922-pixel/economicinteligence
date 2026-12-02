import { useEffect, useMemo, useState } from "react";
import * as echarts from "echarts";
import { ChartContainer, TERMINAL_CHART_BASE } from "../components/ChartContainer";
import { ModuleIntelligencePanel } from "../components/ModuleIntelligencePanel";
import { ErrorState, KpiCard, LoadingSkeleton, SectionHeader } from "../components/UiPrimitives";
import { apiFetch } from "../lib/apiClient";
import { formatCurrencyAmount, formatNumber } from "../lib/formatters";
import { useAppStore } from "../store/useAppStore";

interface CompanyStateResponse {
  company: { id: string; name: string; industry: string; totalDebtIdr: string };
  exposure: {
    importCostSharePct: string;
    usdRevenueSharePct: string;
    usdDebtIdrEq: string;
    floatingRateDebtIdr: string;
    energyShareOfCogsPct: string;
    logisticsShareOfOpexPct: string;
    laborShareOfOpexPct: string;
    demandGdpElasticity: string;
    priceInflationPassThroughPct: string;
    fxHedgeRatioPct: string;
  };
  presets: Record<
    string,
    {
      label: string;
      shocks: {
        gdpGrowthDeltaPp: number;
        inflationDeltaPp: number;
        fxDepreciationPct: number;
        interestRateDeltaBps: number;
        commodityEnergyDeltaPct: number;
        wageGrowthDeltaPp: number;
      };
    }
  >;
  scenarios: Array<{
    id: string;
    name: string;
    scenarioType: string;
    status: string;
    createdAt: string;
  }>;
}

interface SimulationResponse {
  runId: string;
  impact: {
    baseline: Record<string, number>;
    impacted: Record<string, number>;
    attribution: Array<{
      driver: string;
      transmissionChannel: string;
      revenueDeltaIdr: number;
      cogsDeltaIdr: number;
      opexDeltaIdr: number;
      interestDeltaIdr: number;
      ebitdaDeltaIdr: number;
      netIncomeDeltaIdr: number;
    }>;
    ratios: Record<string, number>;
    reconciliationDiffIdr: number;
  };
  monteCarlo: {
    trials: number;
    ebitdaP05: number;
    ebitdaP50: number;
    ebitdaP95: number;
    netIncomeP05: number;
    netIncomeP50: number;
    netIncomeP95: number;
    probabilityNetIncomeNegativePct: number;
    probabilityCoverageBelow15Pct: number;
    histogramBins: Array<{ rangeLabel: string; count: number }>;
  } | null;
  reverseStress: {
    fxDepreciationBreakevenPct: number;
    interestRateShockBreakevenBps: number;
    energyCommodityBreakevenPct: number;
    gdpContractionBreakevenPp: number;
  };
}

export function ScenarioImpactView({ mode = "scenarios" }: { mode?: "scenarios" | "financial_impact" }) {
  const { activeCompanyId, currency } = useAppStore();
  const [companyState, setCompanyState] = useState<CompanyStateResponse | null>(null);
  const [simResult, setSimResult] = useState<SimulationResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [simulating, setSimulating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  const [presetKey, setPresetKey] = useState<string>("pessimistic");
  const [scenarioName, setScenarioName] = useState<string>("Stress Test Kuartalan 2027");
  const [shocks, setShocks] = useState({
    gdpGrowthDeltaPp: -0.9,
    inflationDeltaPp: 1.4,
    fxDepreciationPct: 6.5,
    interestRateDeltaBps: 100,
    commodityEnergyDeltaPct: 16.0,
    wageGrowthDeltaPp: 1.5,
  });

  // Editable exposure profile
  const [expForm, setExpForm] = useState({
    importCostSharePct: 44,
    usdRevenueSharePct: 18,
    fxHedgeRatioPct: 38,
    energyShareOfCogsPct: 19.5,
    demandGdpElasticity: 1.35,
    priceInflationPassThroughPct: 52,
    floatingRateDebtIdr: 980000000000,
    usdDebtIdrEq: 540000000000,
    logisticsShareOfOpexPct: 24,
    laborShareOfOpexPct: 42,
  });

  const loadCompanyState = async () => {
    if (!activeCompanyId) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await apiFetch<CompanyStateResponse>(`/api/v1/finance/company-state?companyId=${activeCompanyId}`);
      setCompanyState(res);
      if (res.exposure) {
        setExpForm({
          importCostSharePct: Number(res.exposure.importCostSharePct),
          usdRevenueSharePct: Number(res.exposure.usdRevenueSharePct),
          fxHedgeRatioPct: Number(res.exposure.fxHedgeRatioPct),
          energyShareOfCogsPct: Number(res.exposure.energyShareOfCogsPct),
          demandGdpElasticity: Number(res.exposure.demandGdpElasticity),
          priceInflationPassThroughPct: Number(res.exposure.priceInflationPassThroughPct),
          floatingRateDebtIdr: Number(res.exposure.floatingRateDebtIdr),
          usdDebtIdrEq: Number(res.exposure.usdDebtIdrEq),
          logisticsShareOfOpexPct: Number(res.exposure.logisticsShareOfOpexPct),
          laborShareOfOpexPct: Number(res.exposure.laborShareOfOpexPct),
        });
      }
      await runSimulation(res.company.id, shocks, false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal memuat profil finansial perusahaan.");
    } finally {
      setLoading(false);
    }
  };

  const runSimulation = async (
    companyId: string,
    shockInputs = shocks,
    saveScenario = false
  ) => {
    setSimulating(true);
    setErrorMsg(null);
    setSaveMessage(null);
    try {
      const res = await apiFetch<SimulationResponse>("/api/v1/finance/impact/simulate", {
        method: "POST",
        body: JSON.stringify({
          companyId,
          scenarioName: saveScenario ? scenarioName : undefined,
          scenarioType: presetKey,
          saveScenario,
          runMonteCarlo: true,
          monteCarloTrials: 1000,
          shocks: shockInputs,
        }),
      });
      setSimResult(res);
      if (saveScenario) {
        setSaveMessage(`Skenario "${scenarioName}" tersimpan ke database (layer terpisah dari GL Aktual).`);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Simulasi dampak finansial gagal.");
    } finally {
      setSimulating(false);
    }
  };

  useEffect(() => {
    void loadCompanyState();
  }, [activeCompanyId]);

  const handleSaveExposures = async () => {
    if (!activeCompanyId) return;
    setErrorMsg(null);
    setSaveMessage(null);
    try {
      await apiFetch("/api/v1/finance/exposures", {
        method: "PUT",
        body: JSON.stringify({ companyId: activeCompanyId, ...expForm }),
      });
      setSaveMessage("Profil eksposur makro perusahaan berhasil diperbarui.");
      await runSimulation(activeCompanyId, shocks, false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal menyimpan profil eksposur.");
    }
  };

  // Waterfall Chart Option (Baseline EBITDA -> Driver Attribution -> Impacted EBITDA)
  const waterfallOption = useMemo<echarts.EChartsCoreOption | null>(() => {
    if (!simResult) return null;
    const baseEbitda = simResult.impact.baseline.ebitdaIdr;
    const impactedEbitda = simResult.impact.impacted.ebitdaIdr;
    const attrs = simResult.impact.attribution.filter((a) => Math.abs(a.ebitdaDeltaIdr) > 0);

    const labels = ["Baseline EBITDA", ...attrs.map((a) => a.driver), "Impacted EBITDA"];
    const helper: Array<number | string> = [0];
    const positive: Array<number | string> = [Number((baseEbitda / 1e9).toFixed(2))];
    const negative: Array<number | string> = ["-"];

    let running = baseEbitda;
    for (const a of attrs) {
      const delta = a.ebitdaDeltaIdr;
      if (delta >= 0) {
        helper.push(Number((running / 1e9).toFixed(2)));
        positive.push(Number((delta / 1e9).toFixed(2)));
        negative.push("-");
      } else {
        helper.push(Number(((running + delta) / 1e9).toFixed(2)));
        positive.push("-");
        negative.push(Number((Math.abs(delta) / 1e9).toFixed(2)));
      }
      running += delta;
    }

    helper.push(0);
    positive.push(Number((impactedEbitda / 1e9).toFixed(2)));
    negative.push("-");

    return {
      ...TERMINAL_CHART_BASE,
      xAxis: {
        type: "category",
        data: labels,
        axisLabel: { color: "#929EB3", fontSize: 10, interval: 0, rotate: 12 },
        axisLine: { lineStyle: { color: "#273449" } },
      },
      yAxis: {
        type: "value",
        axisLabel: { color: "#929EB3", fontSize: 11, formatter: "{value} M" },
        splitLine: { lineStyle: { color: "#273449", type: "dashed" } },
      },
      series: [
        {
          name: "Base",
          type: "bar",
          stack: "total",
          itemStyle: { borderColor: "transparent", color: "transparent" },
          emphasis: { itemStyle: { borderColor: "transparent", color: "transparent" } },
          data: helper,
        },
        {
          name: "Kontribusi Positif / Total (Miliar IDR)",
          type: "bar",
          stack: "total",
          itemStyle: { color: "#22C9A0" },
          data: positive,
        },
        {
          name: "Tekanan Biaya (Miliar IDR)",
          type: "bar",
          stack: "total",
          itemStyle: { color: "#F15B68" },
          data: negative,
        },
      ],
    };
  }, [simResult]);

  // Monte Carlo Distribution Histogram
  const monteCarloOption = useMemo<echarts.EChartsCoreOption | null>(() => {
    if (!simResult?.monteCarlo) return null;
    const bins = simResult.monteCarlo.histogramBins;
    return {
      ...TERMINAL_CHART_BASE,
      xAxis: {
        type: "category",
        data: bins.map((b) => b.rangeLabel),
        axisLabel: { color: "#929EB3", fontSize: 10 },
        axisLine: { lineStyle: { color: "#273449" } },
      },
      yAxis: {
        type: "value",
        axisLabel: { color: "#929EB3", fontSize: 11 },
        splitLine: { lineStyle: { color: "#273449", type: "dashed" } },
      },
      series: [
        {
          name: "Frekuensi Simulasi EBITDA",
          type: "bar",
          data: bins.map((b) => b.count),
          itemStyle: { color: "#6578FF", borderRadius: [3, 3, 0, 0] },
        },
      ],
    };
  }, [simResult]);

  if (loading && !companyState) return <LoadingSkeleton rows={6} />;

  return (
    <div className="space-y-6">
      <SectionHeader
        title={
          mode === "scenarios"
            ? "Module 11 — Scenario, Monte Carlo & Reverse Stress Testing"
            : "Module 12 — Macro-to-Financial Impact Engine"
        }
        subtitle={`${companyState?.company.name ?? ""} · Simulasi terisolasi penuh (tidak pernah mengubah General Ledger aktual)`}
        actions={
          <button
            type="button"
            disabled={simulating || !activeCompanyId}
            onClick={() => activeCompanyId && runSimulation(activeCompanyId, shocks, true)}
            className="rounded bg-[#22C9A0] px-4 py-2 text-xs font-semibold text-[#080D17] hover:bg-[#1eb38e] disabled:opacity-50 whitespace-nowrap"
          >
            Simpan Skenario & Hasil
          </button>
        }
      />

      {errorMsg && <ErrorState message={errorMsg} />}
      {saveMessage && (
        <div className="rounded-lg border border-[#22C9A0]/40 bg-[#111827] px-4 py-3 text-xs text-[#22C9A0]">
          {saveMessage}
        </div>
      )}

      {/* Scenario Shocks Sliders + Exposure Calibration */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="rounded-lg border border-[#273449] bg-[#111827] p-5 lg:col-span-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-[#F2F5FC]">Parameter Shock Makroekonomi</h3>
            {companyState && (
              <select
                value={presetKey}
                onChange={(e) => {
                  const key = e.target.value;
                  setPresetKey(key);
                  const preset = companyState.presets[key];
                  if (preset) {
                    setShocks(preset.shocks);
                    setScenarioName(preset.label);
                  }
                }}
                className="rounded border border-[#273449] bg-[#080D17] px-2.5 py-1.5 text-xs text-[#F2F5FC]"
              >
                {Object.entries(companyState.presets).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.label}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="mb-3">
            <input
              type="text"
              value={scenarioName}
              onChange={(e) => setScenarioName(e.target.value)}
              className="w-full rounded border border-[#273449] bg-[#080D17] px-3 py-1.5 text-xs text-[#F2F5FC]"
              placeholder="Nama Skenario..."
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {[
              { key: "fxDepreciationPct", label: "Depresiasi USD/IDR (%)", min: -15, max: 30, step: 0.5 },
              { key: "interestRateDeltaBps", label: "Perubahan BI Rate (bps)", min: -300, max: 500, step: 25 },
              { key: "inflationDeltaPp", label: "Delta Inflasi CPI (pp)", min: -3, max: 8, step: 0.2 },
              { key: "gdpGrowthDeltaPp", label: "Delta Pertumbuhan PDB (pp)", min: -6, max: 4, step: 0.2 },
              { key: "commodityEnergyDeltaPct", label: "Shock Harga Energi (%)", min: -40, max: 80, step: 1 },
              { key: "wageGrowthDeltaPp", label: "Delta Pertumbuhan Upah (pp)", min: -2, max: 8, step: 0.2 },
            ].map((s) => {
              const val = shocks[s.key as keyof typeof shocks];
              return (
                <div key={s.key} className="rounded border border-[#273449]/60 bg-[#080D17]/50 p-2.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-[#929EB3]">{s.label}</span>
                    <span className="font-mono-tabular font-semibold text-[#F2F5FC]">
                      {val > 0 ? `+${val}` : val}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={s.min}
                    max={s.max}
                    step={s.step}
                    value={val}
                    onChange={(e) =>
                      setShocks((prev) => ({ ...prev, [s.key]: Number(e.target.value) }))
                    }
                    className="mt-1.5 w-full accent-[#6578FF]"
                  />
                </div>
              );
            })}
          </div>

          <button
            type="button"
            disabled={simulating || !activeCompanyId}
            onClick={() => activeCompanyId && runSimulation(activeCompanyId, shocks, false)}
            className="mt-4 w-full rounded bg-[#6578FF] px-4 py-2 text-xs font-medium text-[#F2F5FC] hover:bg-[#5366ee] disabled:opacity-50"
          >
            {simulating ? "Menjalankan 1.000 Monte Carlo Trials..." : "Hitung Dampak Finansial & Monte Carlo"}
          </button>
        </div>

        {/* Company Exposure Profile */}
        <div className="rounded-lg border border-[#273449] bg-[#111827] p-5 lg:col-span-6">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#F2F5FC]">Kalibrasi Eksposur Finansial Perusahaan</h3>
            <button
              type="button"
              onClick={handleSaveExposures}
              className="rounded border border-[#273449] bg-[#192235] px-3 py-1 text-xs font-medium text-[#F2F5FC] hover:border-[#22C9A0]"
            >
              Simpan Eksposur
            </button>
          </div>
          <div className="grid grid-cols-2 gap-3 text-xs">
            {[
              { key: "importCostSharePct", label: "Porsi Biaya Impor (% COGS)" },
              { key: "fxHedgeRatioPct", label: "Rasio FX Hedging (%)" },
              { key: "usdRevenueSharePct", label: "Pendapatan Berdenominasi USD (%)" },
              { key: "energyShareOfCogsPct", label: "Porsi Energi (% COGS)" },
              { key: "demandGdpElasticity", label: "Elastisitas Permintaan vs PDB" },
              { key: "priceInflationPassThroughPct", label: "Pass-Through Inflasi ke Harga (%)" },
            ].map((f) => (
              <label key={f.key} className="block">
                <span className="text-[#929EB3]">{f.label}</span>
                <input
                  type="number"
                  step="0.1"
                  value={expForm[f.key as keyof typeof expForm]}
                  onChange={(e) =>
                    setExpForm((prev) => ({ ...prev, [f.key]: Number(e.target.value) }))
                  }
                  className="font-mono-tabular mt-1 w-full rounded border border-[#273449] bg-[#080D17] px-2.5 py-1.5 text-xs text-[#F2F5FC]"
                />
              </label>
            ))}
          </div>

          {simResult && (
            <div className="mt-4 border-t border-[#273449] pt-3">
              <div className="text-xs font-semibold text-[#F5B942]">
                Reverse Stress Testing (Titik Kritis Laba Negatif atau Coverage &lt; 1.5x)
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                <div>
                  <span className="text-[#929EB3]">FX Breakeven</span>
                  <div className="font-mono-tabular font-semibold text-[#F2F5FC]">
                    +{simResult.reverseStress.fxDepreciationBreakevenPct}%
                  </div>
                </div>
                <div>
                  <span className="text-[#929EB3]">Rate Breakeven</span>
                  <div className="font-mono-tabular font-semibold text-[#F2F5FC]">
                    +{simResult.reverseStress.interestRateShockBreakevenBps} bps
                  </div>
                </div>
                <div>
                  <span className="text-[#929EB3]">Energy Breakeven</span>
                  <div className="font-mono-tabular font-semibold text-[#F2F5FC]">
                    +{simResult.reverseStress.energyCommodityBreakevenPct}%
                  </div>
                </div>
                <div>
                  <span className="text-[#929EB3]">GDP Contraction</span>
                  <div className="font-mono-tabular font-semibold text-[#F2F5FC]">
                    {simResult.reverseStress.gdpContractionBreakevenPp} pp
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Results KPIs + Charts */}
      {simResult && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard
              title="EBITDA Skenario"
              value={formatCurrencyAmount(simResult.impact.impacted.ebitdaIdr, currency)}
              deltaText={`Delta: ${formatCurrencyAmount(
                simResult.impact.impacted.ebitdaIdr - simResult.impact.baseline.ebitdaIdr,
                currency
              )}`}
              deltaTone={
                simResult.impact.impacted.ebitdaIdr >= simResult.impact.baseline.ebitdaIdr
                  ? "positive"
                  : "negative"
              }
              meta={[
                `Margin: ${formatNumber(simResult.impact.ratios.impactedEbitdaMarginPct)}%`,
                `Reconciled Diff: ${simResult.impact.reconciliationDiffIdr}`,
              ]}
            />
            <KpiCard
              title="Laba Bersih (Net Income)"
              value={formatCurrencyAmount(simResult.impact.impacted.netIncomeIdr, currency)}
              deltaText={`Delta: ${formatCurrencyAmount(
                simResult.impact.impacted.netIncomeIdr - simResult.impact.baseline.netIncomeIdr,
                currency
              )}`}
              deltaTone={
                simResult.impact.impacted.netIncomeIdr >= simResult.impact.baseline.netIncomeIdr
                  ? "positive"
                  : "negative"
              }
              meta={[`Net Margin: ${formatNumber(simResult.impact.ratios.impactedNetMarginPct)}%`]}
            />
            <KpiCard
              title="Operating Cash Flow & Working Cap"
              value={formatCurrencyAmount(simResult.impact.impacted.operatingCashFlowIdr, currency)}
              deltaText={`WC: ${formatCurrencyAmount(simResult.impact.impacted.workingCapitalIdr, currency)}`}
              deltaTone="neutral"
              meta={[`Interest Cov: ${formatNumber(simResult.impact.ratios.impactedInterestCoverage)}x`]}
            />
            <KpiCard
              title="Risiko Tail Monte Carlo (1.000 Trials)"
              value={`P05: ${formatCurrencyAmount(simResult.monteCarlo?.ebitdaP05 ?? 0, currency)}`}
              deltaText={`P(Laba < 0): ${simResult.monteCarlo?.probabilityNetIncomeNegativePct ?? 0}%`}
              deltaTone={(simResult.monteCarlo?.probabilityNetIncomeNegativePct ?? 0) > 10 ? "negative" : "warning"}
              meta={[`P(Cov < 1.5x): ${simResult.monteCarlo?.probabilityCoverageBelow15Pct ?? 0}%`]}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <ChartContainer
                title="Waterfall Attribution EBITDA (Miliar IDR)"
                subtitle="Kontribusi tiap driver makro dari Baseline EBITDA ke Impacted EBITDA"
                option={waterfallOption}
                loading={simulating}
                height={320}
              />
            </div>
            <div className="lg:col-span-5">
              <ChartContainer
                title="Distribusi EBITDA Monte Carlo (1.000 Simulasi)"
                subtitle="Sebaran probabilistik guncangan makro terkorelasi"
                option={monteCarloOption}
                loading={simulating}
                height={320}
              />
            </div>
          </div>

          {/* Driver Attribution Table */}
          <div className="overflow-x-auto rounded-lg border border-[#273449] bg-[#111827] p-4">
            <h3 className="mb-3 text-sm font-semibold text-[#F2F5FC]">
              Audit Trace Transmisi Makro-ke-Finansial
            </h3>
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#273449] text-[#929EB3]">
                <tr>
                  <th className="py-2 pr-3 font-medium">Driver Makro</th>
                  <th className="py-2 pr-3 font-medium">Kanal Transmisi</th>
                  <th className="py-2 pr-3 text-right font-medium">Delta Revenue</th>
                  <th className="py-2 pr-3 text-right font-medium">Delta COGS</th>
                  <th className="py-2 pr-3 text-right font-medium">Delta OPEX</th>
                  <th className="py-2 pr-3 text-right font-medium">Delta EBITDA</th>
                  <th className="py-2 text-right font-medium">Delta Net Income</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#273449]/50">
                {simResult.impact.attribution.map((row) => (
                  <tr key={row.driver}>
                    <td className="py-2.5 pr-3 font-medium text-[#F2F5FC]">{row.driver}</td>
                    <td className="py-2.5 pr-3 text-[#929EB3]">{row.transmissionChannel}</td>
                    <td className="font-mono-tabular py-2.5 pr-3 text-right text-[#F2F5FC]">
                      {formatCurrencyAmount(row.revenueDeltaIdr, currency)}
                    </td>
                    <td className="font-mono-tabular py-2.5 pr-3 text-right text-[#F5B942]">
                      {formatCurrencyAmount(row.cogsDeltaIdr, currency)}
                    </td>
                    <td className="font-mono-tabular py-2.5 pr-3 text-right text-[#F5B942]">
                      {formatCurrencyAmount(row.opexDeltaIdr, currency)}
                    </td>
                    <td
                      className={`font-mono-tabular py-2.5 pr-3 text-right font-semibold ${
                        row.ebitdaDeltaIdr >= 0 ? "text-[#22C9A0]" : "text-[#F15B68]"
                      }`}
                    >
                      {formatCurrencyAmount(row.ebitdaDeltaIdr, currency)}
                    </td>
                    <td
                      className={`font-mono-tabular py-2.5 text-right font-semibold ${
                        row.netIncomeDeltaIdr >= 0 ? "text-[#22C9A0]" : "text-[#F15B68]"
                      }`}
                    >
                      {formatCurrencyAmount(row.netIncomeDeltaIdr, currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <ModuleIntelligencePanel moduleId={mode === "scenarios" ? "P3.11" : "P3.12"} />
    </div>
  );
}
