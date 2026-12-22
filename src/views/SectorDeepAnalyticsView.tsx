import { useMemo, useState } from "react";
import * as echarts from "echarts";
import { ChartContainer, TERMINAL_CHART_BASE } from "../components/ChartContainer";
import { KpiCard } from "../components/UiPrimitives";
import {
  calcGdpNowcastAndDemand,
  calcGlobalContagionIndex,
  calcIndustryMarginAndBenchmark,
  calcUnitLaborCostImpact,
} from "../engines/phase3DomainAnalytics";
import { formatNumber } from "../lib/formatters";
import { NavSectionId, useAppStore } from "../store/useAppStore";

export function SectorDeepAnalyticsView({ section }: { section: NavSectionId }) {
  const { indicators } = useAppStore();

  const getLatest = (code: string, fallback: number) =>
    indicators.find((i) => i.code === code)?.latestValue ?? fallback;

  const [productivityPct, setProductivityPct] = useState(2.8);
  const [fxVolPct, setFxVolPct] = useState(6.8);

  const gdpNowcastRes = useMemo(
    () =>
      calcGdpNowcastAndDemand({
        consumptionGrowthPct: getLatest("IDN_CONSUMPTION_YOY", 5.14),
        investmentGrowthPct: getLatest("IDN_INVESTMENT_YOY", 5.45),
        pmiManufacturing: getLatest("IDN_PMI_MFG", 53.4),
        globalGdpPct: getLatest("GLB_GDP_YOY", 3.32),
        baselineRevenueIdr: 0,
        demandGdpElasticity: 1,
      }),
    [indicators]
  );

  const ulcRes = useMemo(
    () =>
      calcUnitLaborCostImpact({
        nominalWageGrowthPct: getLatest("IDN_WAGE_GROWTH", 5.85),
        cpiInflationPct: getLatest("IDN_CPI_YOY", 2.76),
        unemploymentRatePct: getLatest("IDN_UNEMPLOYMENT", 4.6),
        productivityGrowthPct: productivityPct,
        baselinePayrollIdr: 0,
        baselineRevenueIdr: 1,
      }),
    [indicators, productivityPct]
  );

  const industryRes = useMemo(
    () =>
      calcIndustryMarginAndBenchmark({
        pmiValue: getLatest("IDN_PMI_MFG", 53.4),
        ppiYoYPct: getLatest("IDN_PPI_YOY", 3.4),
        cpiYoYPct: getLatest("IDN_CPI_YOY", 2.76),
        companyPassThroughPct: 50,
        companyEbitdaMarginPct: 0,
      }),
    [indicators]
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
      legend: { top: 0, textStyle: { color: "#59554E", fontSize: 11 } },
      grid: { top: 36, left: 48, right: 20, bottom: 28, containLabel: true },
      xAxis: {
        type: "category",
        data: ["Konsumsi (54%)", "Investasi PMTB (31%)", "Eksternal (15%)", "Sinyal PMI"],
        axisLabel: { color: "#59554E", fontSize: 11 },
        axisLine: { lineStyle: { color: "#D6D1C7" } },
      },
      yAxis: {
        type: "value",
        name: "Kontribusi (pp)",
        nameTextStyle: { color: "#59554E", fontSize: 10 },
        axisLabel: { color: "#59554E", fontSize: 11 },
        splitLine: { lineStyle: { color: "#D6D1C7", type: "dashed" } },
      },
      series: [
        {
          name: "Kontribusi PDB Nowcast (ESTIMASI SEMENTARA)",
          type: "bar",
          data: [
            out.consumptionContributionPp,
            out.investmentContributionPp,
            Number(
              (
                out.compositeNowcastGdpPct -
                out.consumptionContributionPp -
                out.investmentContributionPp -
                out.pmiSignalAdjustmentPp
              ).toFixed(2)
            ),
            out.pmiSignalAdjustmentPp,
          ],
          itemStyle: { color: "#006BA2", borderRadius: [3, 3, 0, 0] },
        },
      ],
    };
  }, [section, gdpNowcastRes]);

  const globalComparisonChart = useMemo<echarts.EChartsCoreOption | null>(() => {
    if (section !== "global_macro") return null;
    return {
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { color: "#59554E", fontSize: 11 } },
      grid: { top: 36, left: 48, right: 20, bottom: 28, containLabel: true },
      xAxis: {
        type: "category",
        data: ["Indonesia", "Tiongkok", "Global", "Amerika Serikat"],
        axisLabel: { color: "#59554E", fontSize: 11 },
        axisLine: { lineStyle: { color: "#D6D1C7" } },
      },
      yAxis: {
        type: "value",
        name: "% YoY",
        nameTextStyle: { color: "#59554E", fontSize: 10 },
        axisLabel: { color: "#59554E", fontSize: 11 },
        splitLine: { lineStyle: { color: "#D6D1C7", type: "dashed" } },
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
          itemStyle: { color: "#E3120B", borderRadius: [3, 3, 0, 0] },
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
    <section className="mt-6 rounded-none border border-[#D6D1C7] bg-[#FFFFFF] p-5">
      <div className="mb-4 border-b border-[#D6D1C7] pb-3">
        <h3 className="text-sm font-semibold text-[#121212]">
          Analitik Makroekonomi Sektoral Mendalam
        </h3>
        <p className="mt-0.5 text-xs text-[#59554E]">
          Dekomposisi komponen makroekonomi, perbandingan lintas negara, dan sinyal siklus industri
        </p>
      </div>

      {section === "commodities" && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <KpiCard
            title="Minyak Mentah Brent"
            value={`$${formatNumber(getLatest("CMDTY_BRENT", 74))} /bbl`}
            deltaTone="neutral"
            meta={["Energi Global"]}
          />
          <KpiCard
            title="Batu Bara Newcastle"
            value={`$${formatNumber(getLatest("CMDTY_COAL", 118))} /ton`}
            deltaTone="neutral"
            meta={["Energi Thermal"]}
          />
          <KpiCard
            title="Minyak Sawit (CPO)"
            value={`$${formatNumber(getLatest("CMDTY_CPO", 920))} /ton`}
            deltaTone="neutral"
            meta={["Komoditas Agrikultur"]}
          />
          <KpiCard
            title="Emas Spot (XAU/USD)"
            value={`$${formatNumber(getLatest("CMDTY_GOLD", 2850))} /oz`}
            deltaTone="neutral"
            meta={["Safe-Haven Global"]}
          />
        </div>
      )}

      {section === "gdp_growth" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="grid grid-cols-1 gap-3 lg:col-span-4">
            <KpiCard
              title="GDP Nowcast (ESTIMASI SEMENTARA)"
              value={`${formatNumber(gdpNowcastRes.output.compositeNowcastGdpPct)}%`}
              deltaTone="positive"
              meta={["Kombinasi Konsumsi + PMTB + PMI"]}
            />
            <KpiCard
              title="Kontribusi Konsumsi Rumah Tangga"
              value={`+${formatNumber(gdpNowcastRes.output.consumptionContributionPp)} pp`}
              deltaTone="neutral"
              meta={[`Pertumbuhan: ${formatNumber(getLatest("IDN_CONSUMPTION_YOY", 5.14))}% YoY`]}
            />
            <KpiCard
              title="Kontribusi Investasi (PMTB)"
              value={`+${formatNumber(gdpNowcastRes.output.investmentContributionPp)} pp`}
              deltaTone="neutral"
              meta={[`Pertumbuhan: ${formatNumber(getLatest("IDN_INVESTMENT_YOY", 5.45))}% YoY`]}
            />
          </div>
          <div className="lg:col-span-8">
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
          <div className="space-y-3 rounded border border-[#D6D1C7]/70 bg-[#F4F1EA] p-4 lg:col-span-5">
            <div className="text-xs font-semibold text-[#E3120B]">
              Asumsi Produktivitas Tenaga Kerja Nasional
            </div>
            <div>
              <div className="flex justify-between text-xs text-[#59554E]">
                <span>Pertumbuhan Produktivitas (%)</span>
                <span className="font-mono-tabular text-[#121212]">{productivityPct.toFixed(1)}%</span>
              </div>
              <input
                type="range"
                min={0.5}
                max={6.5}
                step={0.1}
                value={productivityPct}
                onChange={(e) => setProductivityPct(Number(e.target.value))}
                className="mt-1 w-full accent-[#E3120B]"
              />
            </div>
            <div className="text-[11px] text-[#59554E]">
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
              meta={["Upah Nominal − Produktivitas"]}
            />
            <KpiCard
              title="Tingkat Pengangguran Terbuka"
              value={`${formatNumber(getLatest("IDN_UNEMPLOYMENT", 4.6))}%`}
              deltaTone="neutral"
              meta={["Sumber: BPS_IDN"]}
            />
          </div>
        </div>
      )}

      {section === "industry" && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <KpiCard
            title="Fase Siklus PMI Manufaktur"
            value={industryRes.output.pmiCyclePhase}
            deltaText={`PMI: ${formatNumber(getLatest("IDN_PMI_MFG", 53.4))}`}
            deltaTone="positive"
            meta={["Ambang ekspansi: 50.0"]}
          />
          <KpiCard
            title="Spread PPI vs CPI"
            value={`${industryRes.output.ppiCpiMarginSpreadPp >= 0 ? "+" : ""}${industryRes.output.ppiCpiMarginSpreadPp} pp`}
            deltaText={`PPI: ${formatNumber(getLatest("IDN_PPI_YOY", 3.4))}% · CPI: ${formatNumber(getLatest("IDN_CPI_YOY", 2.76))}%`}
            deltaTone="warning"
            meta={["Indikator tekanan harga input"]}
          />
          <KpiCard
            title="Sinyal Dinamika Harga Sektor"
            value={industryRes.output.pricingPowerStatus}
            deltaTone="neutral"
            meta={["Berdasarkan rasio PPI terhadap CPI"]}
          />
        </div>
      )}

      {section === "global_macro" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="space-y-3 rounded border border-[#D6D1C7]/70 bg-[#F4F1EA] p-4 lg:col-span-5">
            <div className="text-xs font-semibold text-[#E3120B]">
              Indeks Kontagion Global & Diferensial Kebijakan
            </div>
            <div>
              <div className="flex justify-between text-xs text-[#59554E]">
                <span>Asumsi Volatilitas FX Tahunan (%)</span>
                <span className="font-mono-tabular text-[#121212]">{fxVolPct.toFixed(1)}%</span>
              </div>
              <input
                type="range"
                min={2}
                max={20}
                step={0.5}
                value={fxVolPct}
                onChange={(e) => setFxVolPct(Number(e.target.value))}
                className="mt-1 w-full accent-[#E3120B]"
              />
            </div>
            <div className="grid grid-cols-2 gap-3 pt-2">
              <KpiCard
                title="Indeks Risiko Eksternal"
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
