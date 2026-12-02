import { useMemo, useState } from "react";
import * as echarts from "echarts";
import { ChartContainer, TERMINAL_CHART_BASE } from "../components/ChartContainer";
import { KpiCard } from "../components/UiPrimitives";
import {
  calcCommodityProcurementImpact,
  calcGdpNowcastAndDemand,
  calcGlobalContagionIndex,
  calcIndustryMarginAndBenchmark,
  calcUnitLaborCostImpact,
} from "../engines/phase3DomainAnalytics";
import { formatCurrencyAmount, formatNumber } from "../lib/formatters";
import { NavSectionId, useAppStore } from "../store/useAppStore";

export function SectorDeepAnalyticsView({ section }: { section: NavSectionId }) {
  const { indicators, companies, activeCompanyId, currency } = useAppStore();
  const activeCompany = companies.find((c) => c.id === activeCompanyId) ?? companies[0];

  const baseRev = activeCompany ? Number(activeCompany.annualRevenueIdr) : 4_850_000_000_000;
  const baseCogs = Math.round(baseRev * 0.68);
  const baseLog = Math.round(baseRev * 0.031);
  const basePay = Math.round(baseRev * 0.054);
  const baseMargin = activeCompany ? Number(activeCompany.ebitdaMarginPct) : 19.2;

  const getLatest = (code: string, fallback: number) =>
    indicators.find((i) => i.code === code)?.latestValue ?? fallback;

  // Interactive calculator states for Modules 05–09
  const [brentShockPct, setBrentShockPct] = useState(12);
  const [coalShockPct, setCoalShockPct] = useState(8);
  const [energySharePct, setEnergySharePct] = useState(19.5);

  const [demandElasticity, setDemandElasticity] = useState(1.35);
  const [productivityPct, setProductivityPct] = useState(2.8);
  const [passThroughPct, setPassThroughPct] = useState(52);
  const [fxVolPct, setFxVolPct] = useState(6.8);

  const commodityRes = useMemo(
    () =>
      calcCommodityProcurementImpact({
        baselineCogsIdr: baseCogs,
        baselineLogisticsIdr: baseLog,
        baselineRevenueIdr: baseRev,
        energyShareOfCogsPct: energySharePct,
        brentChangePct: brentShockPct,
        coalChangePct: coalShockPct,
        cpoChangePct: 5,
        copperChangePct: 4,
      }),
    [baseCogs, baseLog, baseRev, energySharePct, brentShockPct, coalShockPct]
  );

  const gdpNowcastRes = useMemo(
    () =>
      calcGdpNowcastAndDemand({
        consumptionGrowthPct: getLatest("IDN_CONSUMPTION_YOY", 5.14),
        investmentGrowthPct: getLatest("IDN_INVESTMENT_YOY", 5.45),
        pmiManufacturing: getLatest("IDN_PMI_MFG", 53.4),
        globalGdpPct: getLatest("GLB_GDP_YOY", 3.32),
        baselineRevenueIdr: baseRev,
        demandGdpElasticity: demandElasticity,
      }),
    [indicators, baseRev, demandElasticity]
  );

  const ulcRes = useMemo(
    () =>
      calcUnitLaborCostImpact({
        nominalWageGrowthPct: getLatest("IDN_WAGE_GROWTH", 5.85),
        cpiInflationPct: getLatest("IDN_CPI_YOY", 2.76),
        unemploymentRatePct: getLatest("IDN_UNEMPLOYMENT", 4.6),
        productivityGrowthPct: productivityPct,
        baselinePayrollIdr: basePay,
        baselineRevenueIdr: baseRev,
      }),
    [indicators, productivityPct, basePay, baseRev]
  );

  const industryRes = useMemo(
    () =>
      calcIndustryMarginAndBenchmark({
        pmiValue: getLatest("IDN_PMI_MFG", 53.4),
        ppiYoYPct: getLatest("IDN_PPI_YOY", 3.4),
        cpiYoYPct: getLatest("IDN_CPI_YOY", 2.76),
        companyPassThroughPct: passThroughPct,
        companyEbitdaMarginPct: baseMargin,
      }),
    [indicators, passThroughPct, baseMargin]
  );

  const contagionRes = useMemo(
    () =>
      calcGlobalContagionIndex({
        usGdpPct: getLatest("USA_GDP_YOY", 2.35),
        chinaGdpPct: getLatest("CHN_GDP_YOY", 4.62),
        globalGdpPct: getLatest("GLB_GDP_YOY", 3.32),
        biRatePct: getLatest("IDN_BI_RATE", 5.0),
        fedRatePct: getLatest("USA_FED_RATE", 3.5),
        fxVolatilityPct: fxVolPct,
      }),
    [indicators, fxVolPct]
  );

  const gdpContributionChart = useMemo<echarts.EChartsCoreOption | null>(() => {
    if (section !== "gdp_growth") return null;
    const out = gdpNowcastRes.output;
    return {
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { color: "#929EB3", fontSize: 11 } },
      grid: { top: 36, left: 48, right: 20, bottom: 28, containLabel: true },
      xAxis: {
        type: "category",
        data: ["Konsumsi (54%)", "Investasi PMTB (31%)", "Eksternal (15%)", "Sinyal PMI"],
        axisLabel: { color: "#929EB3", fontSize: 11 },
        axisLine: { lineStyle: { color: "#273449" } },
      },
      yAxis: {
        type: "value",
        name: "Kontribusi (pp)",
        nameTextStyle: { color: "#929EB3", fontSize: 10 },
        axisLabel: { color: "#929EB3", fontSize: 11 },
        splitLine: { lineStyle: { color: "#273449", type: "dashed" } },
      },
      series: [
        {
          name: "Kontribusi PDB Nowcast (ESTIMASI SEMENTARA)",
          type: "bar",
          data: [
            out.consumptionContributionPp,
            out.investmentContributionPp,
            Number((out.compositeNowcastGdpPct - out.consumptionContributionPp - out.investmentContributionPp - out.pmiSignalAdjustmentPp).toFixed(2)),
            out.pmiSignalAdjustmentPp,
          ],
          itemStyle: { color: "#22C9A0", borderRadius: [3, 3, 0, 0] },
        },
      ],
    };
  }, [section, gdpNowcastRes]);

  const globalComparisonChart = useMemo<echarts.EChartsCoreOption | null>(() => {
    if (section !== "global_macro") return null;
    return {
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { color: "#929EB3", fontSize: 11 } },
      grid: { top: 36, left: 48, right: 20, bottom: 28, containLabel: true },
      xAxis: {
        type: "category",
        data: ["Indonesia", "Tiongkok", "Global", "Amerika Serikat"],
        axisLabel: { color: "#929EB3", fontSize: 11 },
        axisLine: { lineStyle: { color: "#273449" } },
      },
      yAxis: {
        type: "value",
        name: "% YoY",
        nameTextStyle: { color: "#929EB3", fontSize: 10 },
        axisLabel: { color: "#929EB3", fontSize: 11 },
        splitLine: { lineStyle: { color: "#273449", type: "dashed" } },
      },
      series: [
        {
          name: "Pertumbuhan PDB Riil (% YoY)",
          type: "bar",
          data: [
            getLatest("IDN_GDP_YOY", 5.21),
            getLatest("CHN_GDP_YOY", 4.62),
            getLatest("GLB_GDP_YOY", 3.32),
            getLatest("USA_GDP_YOY", 2.35),
          ],
          itemStyle: { color: "#6578FF", borderRadius: [3, 3, 0, 0] },
        },
      ],
    };
  }, [section, indicators]);

  if (
    section !== "commodities" &&
    section !== "gdp_growth" &&
    section !== "labor" &&
    section !== "industry" &&
    section !== "global_macro"
  ) {
    return null;
  }

  return (
    <section className="mt-6 rounded-lg border border-[#273449] bg-[#111827] p-5">
      <div className="mb-4 border-b border-[#273449] pb-3">
        <h3 className="text-sm font-semibold text-[#F2F5FC]">
          Kalkulator Analitik Sektoral Mendalam ({activeCompany?.name ?? "Perusahaan Aktif"})
        </h3>
        <p className="mt-0.5 text-xs text-[#929EB3]">
          Simulasi terkalibrasi berbasis formula terstandar untuk struktur biaya, permintaan, produktivitas, dan risiko eksternal
        </p>
      </div>

      {section === "commodities" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="space-y-3 rounded border border-[#273449]/70 bg-[#080D17]/50 p-4 lg:col-span-5">
            <div className="text-xs font-semibold text-[#F5B942]">
              P3.05 Commodity Procurement & Logistics Stress Calculator
            </div>
            <div>
              <div className="flex justify-between text-xs text-[#929EB3]">
                <span>Kenaikan Harga Minyak Brent (%)</span>
                <span className="font-mono-tabular text-[#F2F5FC]">+{brentShockPct}%</span>
              </div>
              <input
                type="range"
                min={-30}
                max={50}
                value={brentShockPct}
                onChange={(e) => setBrentShockPct(Number(e.target.value))}
                className="mt-1 w-full accent-[#F5B942]"
              />
            </div>
            <div>
              <div className="flex justify-between text-xs text-[#929EB3]">
                <span>Kenaikan Harga Batu Bara (%)</span>
                <span className="font-mono-tabular text-[#F2F5FC]">+{coalShockPct}%</span>
              </div>
              <input
                type="range"
                min={-30}
                max={50}
                value={coalShockPct}
                onChange={(e) => setCoalShockPct(Number(e.target.value))}
                className="mt-1 w-full accent-[#6578FF]"
              />
            </div>
            <div>
              <div className="flex justify-between text-xs text-[#929EB3]">
                <span>Porsi Energi dalam COGS (%)</span>
                <span className="font-mono-tabular text-[#F2F5FC]">{energySharePct}%</span>
              </div>
              <input
                type="range"
                min={5}
                max={40}
                step={0.5}
                value={energySharePct}
                onChange={(e) => setEnergySharePct(Number(e.target.value))}
                className="mt-1 w-full accent-[#22C9A0]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:col-span-7">
            <KpiCard
              title="Inflasi Keranjang Pengadaan"
              value={`${formatNumber(commodityRes.output.weightedProcurementInflationPct)}%`}
              deltaText={`Energi: +${commodityRes.output.energyPriceChangePct}%`}
              deltaTone="warning"
              meta={["60% Energi · 40% Material"]}
            />
            <KpiCard
              title="Tambahan COGS Energi"
              value={formatCurrencyAmount(commodityRes.output.cogsImpactIdr, currency)}
              deltaText={`Logistik: ${formatCurrencyAmount(commodityRes.output.logisticsOpexImpactIdr, currency)}`}
              deltaTone="negative"
              meta={["Proyeksi 12 Bulan"]}
            />
            <KpiCard
              title="Tekanan Gross Margin"
              value={`${commodityRes.output.totalMarginImpactBps} bps`}
              deltaTone="negative"
              meta={[commodityRes.methodology]}
            />
          </div>
        </div>
      )}

      {section === "gdp_growth" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="space-y-3 rounded border border-[#273449]/70 bg-[#080D17]/50 p-4 lg:col-span-5">
            <div className="text-xs font-semibold text-[#22C9A0]">
              P3.06 GDP Nowcast & Corporate Demand Elasticity
            </div>
            <div>
              <div className="flex justify-between text-xs text-[#929EB3]">
                <span>Elastisitas Permintaan Produk vs PDB</span>
                <span className="font-mono-tabular text-[#F2F5FC]">{demandElasticity.toFixed(2)}x</span>
              </div>
              <input
                type="range"
                min={0.5}
                max={2.5}
                step={0.05}
                value={demandElasticity}
                onChange={(e) => setDemandElasticity(Number(e.target.value))}
                className="mt-1 w-full accent-[#22C9A0]"
              />
            </div>
            <div className="grid grid-cols-2 gap-3 pt-2">
              <KpiCard
                title="GDP Nowcast (ESTIMASI SEMENTARA)"
                value={`${formatNumber(gdpNowcastRes.output.compositeNowcastGdpPct)}%`}
                deltaTone="positive"
                meta={["Konsumsi + PMTB + PMI"]}
              />
              <KpiCard
                title="Proyeksi Dampak Volume Revenue"
                value={formatCurrencyAmount(gdpNowcastRes.output.projectedRevenueDeltaIdr, currency)}
                deltaText={`${gdpNowcastRes.output.projectedRevenueGrowthPct >= 0 ? "+" : ""}${gdpNowcastRes.output.projectedRevenueGrowthPct}%`}
                deltaTone={gdpNowcastRes.output.projectedRevenueDeltaIdr >= 0 ? "positive" : "negative"}
              />
            </div>
          </div>
          <div className="lg:col-span-7">
            <ChartContainer
              title="Dekomposisi Kontribusi Pertumbuhan PDB Nowcast (pp)"
              subtitle="Sumber: BPS & Bank Indonesia · ESTIMASI SEMENTARA Berbobot Pengeluaran"
              option={gdpContributionChart}
            />
          </div>
        </div>
      )}

      {section === "labor" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="space-y-3 rounded border border-[#273449]/70 bg-[#080D17]/50 p-4 lg:col-span-5">
            <div className="text-xs font-semibold text-[#6578FF]">
              P3.07 Unit Labor Cost (ULC) & Payroll Sensitivity
            </div>
            <div>
              <div className="flex justify-between text-xs text-[#929EB3]">
                <span>Asumsi Pertumbuhan Produktivitas (%)</span>
                <span className="font-mono-tabular text-[#F2F5FC]">{productivityPct.toFixed(1)}%</span>
              </div>
              <input
                type="range"
                min={0.5}
                max={6.5}
                step={0.1}
                value={productivityPct}
                onChange={(e) => setProductivityPct(Number(e.target.value))}
                className="mt-1 w-full accent-[#6578FF]"
              />
            </div>
            <div className="text-[11px] text-[#929EB3]">
              Formula: {ulcRes.formulaExpression}
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:col-span-7">
            <KpiCard
              title="Pertumbuhan Upah Riil"
              value={`${formatNumber(ulcRes.output.realWageGrowthPct)}%`}
              deltaText={`Nominal: ${ulcRes.output.nominalWageGrowthPct}%`}
              deltaTone="neutral"
              meta={[`Pasar Kerja: ${ulcRes.output.laborTightnessSignal}`]}
            />
            <KpiCard
              title="Unit Labor Cost (ULC) Growth"
              value={`${formatNumber(ulcRes.output.unitLaborCostGrowthPct)}%`}
              deltaTone={ulcRes.output.unitLaborCostGrowthPct > 3 ? "warning" : "positive"}
              meta={["Upah Nominal - Produktivitas"]}
            />
            <KpiCard
              title="Tambahan Beban Payroll Tahunan"
              value={formatCurrencyAmount(ulcRes.output.annualPayrollImpactIdr, currency)}
              deltaText={`${ulcRes.output.operatingMarginImpactBps} bps margin`}
              deltaTone="negative"
            />
          </div>
        </div>
      )}

      {section === "industry" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="space-y-3 rounded border border-[#273449]/70 bg-[#080D17]/50 p-4 lg:col-span-5">
            <div className="text-xs font-semibold text-[#22C9A0]">
              P3.08 Industry Cycle & PPI-CPI Margin Pass-Through
            </div>
            <div>
              <div className="flex justify-between text-xs text-[#929EB3]">
                <span>Kemampuan Pass-Through Harga Jual (%)</span>
                <span className="font-mono-tabular text-[#F2F5FC]">{passThroughPct}%</span>
              </div>
              <input
                type="range"
                min={10}
                max={100}
                value={passThroughPct}
                onChange={(e) => setPassThroughPct(Number(e.target.value))}
                className="mt-1 w-full accent-[#22C9A0]"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:col-span-7">
            <KpiCard
              title="Fase Siklus PMI Manufaktur"
              value={industryRes.output.pmiCyclePhase}
              deltaText={`Status: ${industryRes.output.pricingPowerStatus}`}
              deltaTone={industryRes.output.pricingPowerStatus === "Pricing Power Terjaga" ? "positive" : "warning"}
            />
            <KpiCard
              title="Spread PPI vs CPI"
              value={`${industryRes.output.ppiCpiMarginSpreadPp >= 0 ? "+" : ""}${industryRes.output.ppiCpiMarginSpreadPp} pp`}
              deltaText={`Tekanan Margin: ${industryRes.output.estimatedGrossMarginPressureBps} bps`}
              deltaTone="warning"
            />
            <KpiCard
              title="Benchmark Margin EBITDA"
              value={`${formatNumber(baseMargin)}%`}
              deltaText={`vs Sektor (18%): ${industryRes.output.companyMarginVsThresholdPp >= 0 ? "+" : ""}${industryRes.output.companyMarginVsThresholdPp} pp`}
              deltaTone={industryRes.output.companyMarginVsThresholdPp >= 0 ? "positive" : "negative"}
            />
          </div>
        </div>
      )}

      {section === "global_macro" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="space-y-3 rounded border border-[#273449]/70 bg-[#080D17]/50 p-4 lg:col-span-5">
            <div className="text-xs font-semibold text-[#6578FF]">
              P3.09 Global Contagion & Policy Differential Matrix
            </div>
            <div>
              <div className="flex justify-between text-xs text-[#929EB3]">
                <span>Asumsi Volatilitas FX Tahunan (%)</span>
                <span className="font-mono-tabular text-[#F2F5FC]">{fxVolPct.toFixed(1)}%</span>
              </div>
              <input
                type="range"
                min={2}
                max={20}
                step={0.5}
                value={fxVolPct}
                onChange={(e) => setFxVolPct(Number(e.target.value))}
                className="mt-1 w-full accent-[#6578FF]"
              />
            </div>
            <div className="grid grid-cols-2 gap-3 pt-2">
              <KpiCard
                title="Indeks Risiko Kontagion"
                value={`${contagionRes.output.contagionRiskScore} / 100`}
                deltaText={contagionRes.output.contagionRegime}
                deltaTone={contagionRes.output.contagionRiskScore >= 60 ? "negative" : "warning"}
                meta={[`Spread BI-Fed: ${contagionRes.output.policyRateDifferentialPp} pp`]}
              />
              <KpiCard
                title="PDB Mitra Dagang Berbobot"
                value={`${contagionRes.output.weightedPartnerGdpPct}% YoY`}
                deltaTone="neutral"
                meta={["45% CHN · 30% USA · 25% GLB"]}
              />
            </div>
          </div>
          <div className="lg:col-span-7">
            <ChartContainer
              title="Perbandingan Pertumbuhan PDB Lintas Negara (% YoY)"
              subtitle="Sumber: BPS, FRED, World Bank, IMF WEO"
              option={globalComparisonChart}
            />
          </div>
        </div>
      )}
    </section>
  );
}
