import { useEffect, useMemo, useState } from "react";
import * as echarts from "echarts";
import { jsPDF } from "jspdf";
import {
  Building2,
  Check,
  Download,
  FileText,
  Play,
  RotateCcw,
  ShieldAlert,
} from "lucide-react";
import { ChartContainer, TERMINAL_CHART_BASE } from "./ChartContainer";
import { ErrorState, KpiCard, LoadingSkeleton } from "./UiPrimitives";
import { apiFetch } from "../lib/apiClient";
import { formatNumber } from "../lib/formatters";
import {
  BaselineFinancials,
  CompanyExposureProfile,
  MacroShockInputs,
  calculateMacroToFinancialImpact,
} from "../engines/financialImpactEngine";

interface CompanyRow {
  id: string;
  code: string;
  name: string;
  industry: string;
  countryCode: string;
  annualRevenueIdr: string | number;
  ebitdaMarginPct: string | number;
  totalDebtIdr: string | number;
}

interface GlRow {
  period: string;
  recordLayer: string;
  revenueIdr: string | number;
  cogsIdr: string | number;
  opexIdr: string | number;
  payrollIdr: string | number;
  logisticsIdr: string | number;
  interestExpenseIdr: string | number;
  capexIdr: string | number;
  workingCapitalIdr: string | number;
}

interface ExposureRow {
  importCostSharePct: string | number;
  usdRevenueSharePct: string | number;
  usdDebtIdrEq: string | number;
  floatingRateDebtIdr: string | number;
  energyShareOfCogsPct: string | number;
  logisticsShareOfOpexPct: string | number;
  laborShareOfOpexPct: string | number;
  demandGdpElasticity: string | number;
  priceInflationPassThroughPct: string | number;
  fxHedgeRatioPct: string | number;
}

function toBillionIdr(val: number): string {
  const bn = val / 1_000_000_000;
  return `Rp ${formatNumber(bn, 1)}M`;
}

export function CorporateStressCockpitPanel() {
  const [companies, setCompanies] = useState<CompanyRow[]>([]);
  const [selectedCompanyId, setSelectedCompanyId] = useState<string>("");
  const [activeCompany, setActiveCompany] = useState<CompanyRow | null>(null);
  const [baselineGl, setBaselineGl] = useState<BaselineFinancials | null>(null);
  const [exposure, setExposure] = useState<CompanyExposureProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Interactive macro shock controls
  const [fxDepreciationPct, setFxDepreciationPct] = useState(6.5);
  const [interestRateDeltaBps, setInterestRateDeltaBps] = useState(100);
  const [gdpGrowthDeltaPp, setGdpGrowthDeltaPp] = useState(-0.8);
  const [inflationDeltaPp, setInflationDeltaPp] = useState(1.2);
  const [commodityEnergyDeltaPct, setCommodityEnergyDeltaPct] = useState(15);
  const [wageGrowthDeltaPp, setWageGrowthDeltaPp] = useState(1.0);
  const [hedgeOverridePct, setHedgeOverridePct] = useState<number | null>(null);

  // Server-persisted Monte Carlo / DB save
  const [savingSim, setSavingSim] = useState(false);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [monteCarloMeta, setMonteCarloMeta] = useState<{
    p5EbitdaIdr?: number;
    p50EbitdaIdr?: number;
    p95EbitdaIdr?: number;
    probNegativeNetIncomePct?: number;
  } | null>(null);

  const loadCompaniesAndState = async (targetCompanyId?: string) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      let comps = companies;
      if (comps.length === 0) {
        const master = await apiFetch<{ companies: CompanyRow[] }>("/api/v1/master/overview");
        comps = master.companies ?? [];
        setCompanies(comps);
      }

      const cid = targetCompanyId || selectedCompanyId || comps[0]?.id;
      if (!cid) {
        setErrorMsg("Profil perusahaan belum tersedia di database.");
        setLoading(false);
        return;
      }
      setSelectedCompanyId(cid);

      const stateRes = await apiFetch<{
        company: CompanyRow;
        glSnapshots: GlRow[];
        exposure: ExposureRow;
      }>(`/api/v1/finance/company-state?companyId=${encodeURIComponent(cid)}`);

      setActiveCompany(stateRes.company);
      const gl =
        stateRes.glSnapshots.find((g) => g.recordLayer === "actual") ?? stateRes.glSnapshots[0];
      if (gl && stateRes.exposure) {
        setBaselineGl({
          period: gl.period,
          revenueIdr: Number(gl.revenueIdr),
          cogsIdr: Number(gl.cogsIdr),
          opexIdr: Number(gl.opexIdr),
          payrollIdr: Number(gl.payrollIdr),
          logisticsIdr: Number(gl.logisticsIdr),
          interestExpenseIdr: Number(gl.interestExpenseIdr),
          capexIdr: Number(gl.capexIdr),
          workingCapitalIdr: Number(gl.workingCapitalIdr),
          totalDebtIdr: Number(stateRes.company.totalDebtIdr),
        });
        const exp: CompanyExposureProfile = {
          importCostSharePct: Number(stateRes.exposure.importCostSharePct),
          usdRevenueSharePct: Number(stateRes.exposure.usdRevenueSharePct),
          usdDebtIdrEq: Number(stateRes.exposure.usdDebtIdrEq),
          floatingRateDebtIdr: Number(stateRes.exposure.floatingRateDebtIdr),
          energyShareOfCogsPct: Number(stateRes.exposure.energyShareOfCogsPct),
          logisticsShareOfOpexPct: Number(stateRes.exposure.logisticsShareOfOpexPct),
          laborShareOfOpexPct: Number(stateRes.exposure.laborShareOfOpexPct),
          demandGdpElasticity: Number(stateRes.exposure.demandGdpElasticity),
          priceInflationPassThroughPct: Number(stateRes.exposure.priceInflationPassThroughPct),
          fxHedgeRatioPct: Number(stateRes.exposure.fxHedgeRatioPct),
        };
        setExposure(exp);
        setHedgeOverridePct(null);
        setMonteCarloMeta(null);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal memuat kokpit stres keuangan.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadCompaniesAndState();
  }, []);

  const effectiveExposure = useMemo(() => {
    if (!exposure) return null;
    return {
      ...exposure,
      fxHedgeRatioPct: hedgeOverridePct !== null ? hedgeOverridePct : exposure.fxHedgeRatioPct,
    };
  }, [exposure, hedgeOverridePct]);

  const shocks: MacroShockInputs = useMemo(
    () => ({
      gdpGrowthDeltaPp,
      inflationDeltaPp,
      fxDepreciationPct,
      interestRateDeltaBps,
      commodityEnergyDeltaPct,
      wageGrowthDeltaPp,
    }),
    [
      gdpGrowthDeltaPp,
      inflationDeltaPp,
      fxDepreciationPct,
      interestRateDeltaBps,
      commodityEnergyDeltaPct,
      wageGrowthDeltaPp,
    ]
  );

  const impact = useMemo(() => {
    if (!baselineGl || !effectiveExposure) return null;
    return calculateMacroToFinancialImpact(baselineGl, effectiveExposure, shocks);
  }, [baselineGl, effectiveExposure, shocks]);

  const handleSaveAndMonteCarlo = async () => {
    if (!selectedCompanyId || savingSim) return;
    setSavingSim(true);
    setSaveNotice(null);
    try {
      const res = await apiFetch<{
        monteCarlo?: {
          p5EbitdaIdr?: number;
          p50EbitdaIdr?: number;
          p95EbitdaIdr?: number;
          probNegativeNetIncomePct?: number;
        };
      }>("/api/v1/finance/impact/simulate", {
        method: "POST",
        body: JSON.stringify({
          companyId: selectedCompanyId,
          scenarioName: `Stress FX ${fxDepreciationPct >= 0 ? "+" : ""}${fxDepreciationPct}% / BI ${interestRateDeltaBps >= 0 ? "+" : ""}${interestRateDeltaBps}bps`,
          scenarioType: "custom",
          saveScenario: true,
          runMonteCarlo: true,
          monteCarloTrials: 1000,
          shocks,
        }),
      });
      if (res.monteCarlo) setMonteCarloMeta(res.monteCarlo);
      setSaveNotice("Simulasi 1.000 jalur Monte Carlo tersimpan ke PostgreSQL (financial_impact_runs).");
      window.setTimeout(() => setSaveNotice(null), 5000);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal menyimpan simulasi.");
    } finally {
      setSavingSim(false);
    }
  };

  const handleExportCsv = () => {
    if (!impact || !activeCompany) return;
    const rows = [
      ["Perusahaan", activeCompany.name, "Sektor", activeCompany.industry, "Periode GL", baselineGl?.period ?? ""],
      ["Shock FX (%)", String(fxDepreciationPct), "Shock BI Rate (bps)", String(interestRateDeltaBps), "Shock PDB (pp)", String(gdpGrowthDeltaPp)],
      [],
      ["Pos Keuangan (IDR)", "Baseline", "Terdampak", "Delta"],
      ["Pendapatan (Revenue)", String(impact.baseline.revenueIdr), String(impact.impacted.revenueIdr), String(impact.impacted.revenueIdr - impact.baseline.revenueIdr)],
      ["Laba Kotor (Gross Profit)", String(impact.baseline.grossProfitIdr), String(impact.impacted.grossProfitIdr), String(impact.impacted.grossProfitIdr - impact.baseline.grossProfitIdr)],
      ["EBITDA", String(impact.baseline.ebitdaIdr), String(impact.impacted.ebitdaIdr), String(impact.impacted.ebitdaIdr - impact.baseline.ebitdaIdr)],
      ["Beban Bunga", String(impact.baseline.interestExpenseIdr), String(impact.impacted.interestExpenseIdr), String(impact.impacted.interestExpenseIdr - impact.baseline.interestExpenseIdr)],
      ["Laba Bersih (Net Income)", String(impact.baseline.netIncomeIdr), String(impact.impacted.netIncomeIdr), String(impact.impacted.netIncomeIdr - impact.baseline.netIncomeIdr)],
      ["Arus Kas Operasi (OCF)", String(impact.baseline.operatingCashFlowIdr), String(impact.impacted.operatingCashFlowIdr), String(impact.impacted.operatingCashFlowIdr - impact.baseline.operatingCashFlowIdr)],
      [],
      ["Driver Transmisi", "Saluran", "Delta Revenue", "Delta COGS", "Delta Opex", "Delta Bunga", "Delta EBITDA", "Delta Laba Bersih"],
      ...impact.attribution.map((a) => [
        a.driver,
        a.transmissionChannel,
        String(a.revenueDeltaIdr),
        String(a.cogsDeltaIdr),
        String(a.opexDeltaIdr),
        String(a.interestDeltaIdr),
        String(a.ebitdaDeltaIdr),
        String(a.netIncomeDeltaIdr),
      ]),
    ];
    const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `stres-keuangan-${activeCompany.code.toLowerCase()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportBoardroomPdf = () => {
    if (!impact || !activeCompany) return;
    const doc = new jsPDF({ unit: "mm", format: "a4" });
    const pageW = doc.internal.pageSize.getWidth();

    doc.setFillColor(18, 18, 18);
    doc.rect(0, 0, pageW, 25, "F");
    doc.setFillColor(227, 18, 11);
    doc.rect(0, 23, pageW, 2, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.text("CORPORATE TREASURY & CFO STRESS REPORT", 14, 9);
    doc.setFont("times", "bold");
    doc.setFontSize(15);
    doc.text(activeCompany.name, 14, 17);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text(`${activeCompany.industry} · GL ${baselineGl?.period ?? ""}`, pageW - 14, 17, { align: "right" });

    doc.setTextColor(18, 18, 18);
    doc.setFontSize(9.5);
    doc.text(
      `Skenario Kejutan: FX USD/IDR ${fxDepreciationPct >= 0 ? "+" : ""}${fxDepreciationPct}% | BI Rate ${interestRateDeltaBps >= 0 ? "+" : ""}${interestRateDeltaBps} bps | PDB ${gdpGrowthDeltaPp} pp | Energi ${commodityEnergyDeltaPct}% | Hedge FX ${effectiveExposure?.fxHedgeRatioPct ?? 0}%`,
      14,
      34
    );

    let y = 43;
    doc.setFillColor(244, 241, 234);
    doc.rect(14, y, pageW - 28, 7, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.text("POS KEUANGAN", 17, y + 4.8);
    doc.text("BASELINE", 98, y + 4.8, { align: "right" });
    doc.text("TERDAMPAK", 140, y + 4.8, { align: "right" });
    doc.text("SELISIH", pageW - 17, y + 4.8, { align: "right" });
    y += 8;

    const lines = [
      ["Pendapatan (Revenue)", impact.baseline.revenueIdr, impact.impacted.revenueIdr],
      ["Laba Kotor", impact.baseline.grossProfitIdr, impact.impacted.grossProfitIdr],
      ["EBITDA", impact.baseline.ebitdaIdr, impact.impacted.ebitdaIdr],
      ["Beban Bunga", impact.baseline.interestExpenseIdr, impact.impacted.interestExpenseIdr],
      ["Laba Bersih (Net Income)", impact.baseline.netIncomeIdr, impact.impacted.netIncomeIdr],
      ["Arus Kas Operasi (OCF)", impact.baseline.operatingCashFlowIdr, impact.impacted.operatingCashFlowIdr],
    ] as const;

    doc.setFont("helvetica", "normal");
    for (const [label, b, imp] of lines) {
      const delta = imp - b;
      doc.setTextColor(18, 18, 18);
      doc.text(label, 17, y + 4);
      doc.text(toBillionIdr(b), 98, y + 4, { align: "right" });
      doc.text(toBillionIdr(imp), 140, y + 4, { align: "right" });
      doc.setTextColor(delta >= 0 ? 20 : 185, delta >= 0 ? 108 : 28, delta >= 0 ? 67 : 28);
      doc.text(`${delta >= 0 ? "+" : ""}${toBillionIdr(delta)}`, pageW - 17, y + 4, { align: "right" });
      y += 6.5;
    }

    y += 6;
    doc.setTextColor(18, 18, 18);
    doc.setFont("helvetica", "bold");
    doc.text("ATRIBUSI JALUR TRANSMISI KE LABA BERSIH", 14, y);
    y += 6;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    for (const a of impact.attribution) {
      doc.setTextColor(18, 18, 18);
      doc.text(`${a.driver}: ${a.transmissionChannel}`, 14, y);
      doc.text(`${a.netIncomeDeltaIdr >= 0 ? "+" : ""}${toBillionIdr(a.netIncomeDeltaIdr)}`, pageW - 14, y, { align: "right" });
      y += 5.5;
    }

    doc.save(`boardroom-stress-${activeCompany.code.toLowerCase()}.pdf`);
  };

  const plComparisonOption = useMemo<echarts.EChartsCoreOption | null>(() => {
    if (!impact) return null;
    const cats = ["Pendapatan", "Laba Kotor", "EBITDA", "Laba Bersih", "Arus Kas Ops"];
    const baseBn = [
      impact.baseline.revenueIdr,
      impact.baseline.grossProfitIdr,
      impact.baseline.ebitdaIdr,
      impact.baseline.netIncomeIdr,
      impact.baseline.operatingCashFlowIdr,
    ].map((v) => Number((v / 1_000_000_000).toFixed(2)));
    const impBn = [
      impact.impacted.revenueIdr,
      impact.impacted.grossProfitIdr,
      impact.impacted.ebitdaIdr,
      impact.impacted.netIncomeIdr,
      impact.impacted.operatingCashFlowIdr,
    ].map((v) => Number((v / 1_000_000_000).toFixed(2)));

    return {
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { color: "#4A4640", fontSize: 11 } },
      tooltip: {
        ...TERMINAL_CHART_BASE.tooltip,
        trigger: "axis",
        axisPointer: { type: "shadow" },
        valueFormatter: (v: unknown) => (typeof v === "number" ? `Rp ${v.toFixed(1)} Miliar` : "—"),
      },
      grid: { top: 36, left: 52, right: 20, bottom: 26, containLabel: true },
      xAxis: { type: "category", data: cats, axisLabel: { color: "#121212", fontSize: 10.5 } },
      yAxis: {
        type: "value",
        name: "Rp Miliar",
        splitLine: { lineStyle: { color: "#D6D1C7", type: "dashed" } },
      },
      series: [
        { name: "Baseline Aktual", type: "bar", barMaxWidth: 24, data: baseBn, itemStyle: { color: "#006BA2" } },
        { name: "Proyeksi Terdampak", type: "bar", barMaxWidth: 24, data: impBn, itemStyle: { color: "#E3120B" } },
      ],
    };
  }, [impact]);

  const attributionOption = useMemo<echarts.EChartsCoreOption | null>(() => {
    if (!impact) return null;
    const drivers = impact.attribution.map((a) => a.driver);
    const ebitdaDeltas = impact.attribution.map((a) => Number((a.ebitdaDeltaIdr / 1_000_000_000).toFixed(2)));
    const netDeltas = impact.attribution.map((a) => Number((a.netIncomeDeltaIdr / 1_000_000_000).toFixed(2)));

    return {
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { color: "#4A4640", fontSize: 11 } },
      tooltip: {
        ...TERMINAL_CHART_BASE.tooltip,
        trigger: "axis",
        axisPointer: { type: "shadow" },
        valueFormatter: (v: unknown) => (typeof v === "number" ? `Rp ${v >= 0 ? "+" : ""}${v.toFixed(2)} Miliar` : "—"),
      },
      grid: { top: 36, left: 52, right: 24, bottom: 26, containLabel: true },
      xAxis: { type: "value", name: "Rp Miliar", splitLine: { lineStyle: { color: "#D6D1C7", type: "dashed" } } },
      yAxis: { type: "category", data: drivers, axisLabel: { color: "#121212", fontSize: 10.5 } },
      series: [
        { name: "Delta EBITDA", type: "bar", barMaxWidth: 14, data: ebitdaDeltas, itemStyle: { color: "#006BA2" } },
        { name: "Delta Laba Bersih", type: "bar", barMaxWidth: 14, data: netDeltas, itemStyle: { color: "#E3120B" } },
      ],
    };
  }, [impact]);

  if (loading && !impact) return <LoadingSkeleton rows={6} />;

  const ebitdaDelta = impact ? impact.impacted.ebitdaIdr - impact.baseline.ebitdaIdr : 0;
  const niDelta = impact ? impact.impacted.netIncomeIdr - impact.baseline.netIncomeIdr : 0;
  const ocfDelta = impact ? impact.impacted.operatingCashFlowIdr - impact.baseline.operatingCashFlowIdr : 0;

  return (
    <div className="space-y-4">
      {errorMsg && <ErrorState message={errorMsg} />}

      {/* Company Switcher & Action Bar */}
      <div className="glass-bento flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <Building2 className="h-4 w-4 text-[#E3120B]" />
          <span className="text-xs font-bold text-[#121212]">Entitas Perusahaan:</span>
          <select
            aria-label="Pilih profil perusahaan aktif"
            value={selectedCompanyId}
            onChange={(e) => void loadCompaniesAndState(e.target.value)}
            className="rounded-md border border-[#D6D1C7] bg-white px-3 py-1.5 text-xs font-semibold text-[#121212]"
          >
            {companies.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.industry})
              </option>
            ))}
          </select>
          {activeCompany && (
            <span className="font-mono-tabular text-[11px] text-[#59554E]">
              Utang Total: {toBillionIdr(Number(activeCompany.totalDebtIdr))} · GL {baselineGl?.period}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#D6D1C7] bg-white px-3 py-1.5 text-xs font-medium text-[#121212] hover:border-[#006BA2]"
          >
            <Download className="h-3.5 w-3.5" />
            Ekspor CSV Laba Rugi
          </button>
          <button
            type="button"
            onClick={handleExportBoardroomPdf}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#D6D1C7] bg-white px-3 py-1.5 text-xs font-medium text-[#121212] hover:border-[#E3120B]"
          >
            <FileText className="h-3.5 w-3.5" />
            Cetak PDF Boardroom
          </button>
          <button
            type="button"
            disabled={savingSim}
            onClick={handleSaveAndMonteCarlo}
            className="btn-red-gradient inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold disabled:opacity-60"
          >
            <Play className="h-3.5 w-3.5" />
            {savingSim ? "Menjalankan 1.000x..." : "Simpan & Monte Carlo (1.000x)"}
          </button>
        </div>
      </div>

      {saveNotice && (
        <div className="glass-bento glass-bento-info flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-[#146C43]">
          <Check className="h-4 w-4" />
          {saveNotice}
        </div>
      )}

      {impact && (
        <>
          {/* 4 Financial Stress KPI Cards */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <KpiCard
              title="EBITDA Terdampak"
              value={toBillionIdr(impact.impacted.ebitdaIdr)}
              deltaTone={ebitdaDelta >= 0 ? "positive" : "negative"}
              deltaText={`${ebitdaDelta >= 0 ? "+" : ""}${toBillionIdr(ebitdaDelta)} (${impact.ratios.impactedEbitdaMarginPct.toFixed(1)}% margin)`}
              meta={[`Baseline: ${toBillionIdr(impact.baseline.ebitdaIdr)}`]}
            />
            <KpiCard
              title="Laba Bersih (Net Income)"
              value={toBillionIdr(impact.impacted.netIncomeIdr)}
              deltaTone={niDelta >= 0 ? "positive" : "negative"}
              deltaText={`${niDelta >= 0 ? "+" : ""}${toBillionIdr(niDelta)} (${impact.ratios.impactedNetMarginPct.toFixed(1)}% net)`}
              meta={[`Baseline: ${toBillionIdr(impact.baseline.netIncomeIdr)}`]}
            />
            <KpiCard
              title="Arus Kas Operasi (OCF)"
              value={toBillionIdr(impact.impacted.operatingCashFlowIdr)}
              deltaTone={ocfDelta >= 0 ? "positive" : "negative"}
              deltaText={`${ocfDelta >= 0 ? "+" : ""}${toBillionIdr(ocfDelta)} vs baseline`}
              meta={[`Modal Kerja: ${toBillionIdr(impact.impacted.workingCapitalIdr)}`]}
            />
            <KpiCard
              title="Rasio Cakupan Bunga (ICR)"
              value={`${impact.ratios.impactedInterestCoverage.toFixed(2)}x`}
              deltaTone={impact.ratios.impactedInterestCoverage < 2.0 ? "negative" : impact.ratios.impactedInterestCoverage < 3.5 ? "warning" : "positive"}
              deltaText={`Debt/EBITDA: ${impact.ratios.impactedDebtToEbitda.toFixed(2)}x`}
              meta={[`Beban Bunga: ${toBillionIdr(impact.impacted.interestExpenseIdr)}`]}
            />
          </div>

          {monteCarloMeta && (
            <div className="glass-bento flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 text-xs">
              <span className="inline-flex items-center gap-1.5 font-bold text-[#121212]">
                <ShieldAlert className="h-4 w-4 text-[#E3120B]" />
                Hasil Uji Stres Monte Carlo (1.000 Iterasi Stokastik):
              </span>
              <div className="font-mono-tabular flex flex-wrap gap-4 text-[#3F3D39]">
                <span>EBITDA P5 (Downside): <b>{toBillionIdr(monteCarloMeta.p5EbitdaIdr ?? 0)}</b></span>
                <span>EBITDA P50 (Median): <b>{toBillionIdr(monteCarloMeta.p50EbitdaIdr ?? 0)}</b></span>
                <span>EBITDA P95 (Upside): <b>{toBillionIdr(monteCarloMeta.p95EbitdaIdr ?? 0)}</b></span>
                <span className="text-[#B91C1C]">Prob. Rugi Bersih: <b>{(monteCarloMeta.probNegativeNetIncomePct ?? 0).toFixed(1)}%</b></span>
              </div>
            </div>
          )}

          {/* Controls + Charts */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="glass-bento space-y-3 p-4 lg:col-span-4">
              <div className="flex items-center justify-between">
                <h3 className="font-serif text-sm font-bold text-[#121212]">Slider Kejutan Makro &amp; Hedging</h3>
                <button
                  type="button"
                  onClick={() => {
                    setFxDepreciationPct(0);
                    setInterestRateDeltaBps(0);
                    setGdpGrowthDeltaPp(0);
                    setInflationDeltaPp(0);
                    setCommodityEnergyDeltaPct(0);
                    setWageGrowthDeltaPp(0);
                    setHedgeOverridePct(null);
                  }}
                  className="inline-flex items-center gap-1 rounded border border-[#D6D1C7] bg-white px-2 py-0.5 text-[10px] font-medium text-[#59554E] hover:border-[#E3120B]"
                >
                  <RotateCcw className="h-3 w-3" /> Nol-kan
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {[
                  { label: "Krisis Rupiah (+12% FX, +175bps)", fx: 12, bi: 175, gdp: -1.6, inf: 2.2, eng: 28, wag: 1.5 },
                  { label: "Pelunakan (Cut -75bps, FX -3%)", fx: -3, bi: -75, gdp: 0.7, inf: -0.5, eng: -10, wag: 0.5 },
                ].map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => {
                      setFxDepreciationPct(p.fx);
                      setInterestRateDeltaBps(p.bi);
                      setGdpGrowthDeltaPp(p.gdp);
                      setInflationDeltaPp(p.inf);
                      setCommodityEnergyDeltaPct(p.eng);
                      setWageGrowthDeltaPp(p.wag);
                    }}
                    className="rounded border border-[#D6D1C7] bg-white px-2 py-1 text-[10.5px] font-medium text-[#3F3D39] hover:border-[#E3120B]"
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              {[
                { label: "Depresiasi Kurs USD/IDR", val: fxDepreciationPct, set: setFxDepreciationPct, min: -10, max: 25, step: 0.5, unit: "%" },
                { label: "Kejutan Suku Bunga BI Rate", val: interestRateDeltaBps, set: setInterestRateDeltaBps, min: -150, max: 300, step: 25, unit: "bps" },
                { label: "Deviasi Pertumbuhan PDB", val: gdpGrowthDeltaPp, set: setGdpGrowthDeltaPp, min: -4.0, max: 2.5, step: 0.2, unit: "pp" },
                { label: "Kejutan Inflasi IHK", val: inflationDeltaPp, set: setInflationDeltaPp, min: -1.5, max: 5.0, step: 0.2, unit: "pp" },
                { label: "Kejutan Harga Energi / Brent", val: commodityEnergyDeltaPct, set: setCommodityEnergyDeltaPct, min: -30, max: 60, step: 5, unit: "%" },
                { label: "Rasio Lindung Nilai (FX Hedge)", val: effectiveExposure?.fxHedgeRatioPct ?? 35, set: (v: number) => setHedgeOverridePct(v), min: 0, max: 100, step: 5, unit: "%" },
              ].map((s) => (
                <div key={s.label} className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-[#4A4640]">{s.label}</span>
                    <span className="font-mono-tabular font-bold text-[#121212]">
                      {s.val > 0 && s.unit !== "%" ? "+" : ""}{s.val} {s.unit}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={s.min}
                    max={s.max}
                    step={s.step}
                    value={s.val}
                    onChange={(e) => s.set(Number(e.target.value))}
                    className="ei-slider w-full"
                    aria-label={s.label}
                  />
                </div>
              ))}
            </div>

            <div className="space-y-4 lg:col-span-8">
              <ChartContainer
                title="Perbandingan Laba Rugi & Arus Kas: Baseline vs Skenario Stres"
                subtitle="Simulasi deterministik berbasis General Ledger & profil eksposur aktual perusahaan di PostgreSQL"
                option={plComparisonOption}
                height={240}
              />
              <ChartContainer
                title="Atribusi Transmisi Makro ke EBITDA & Laba Bersih"
                subtitle="Dekomposisi kontribusi masing-masing guncangan kurs, suku bunga, inflasi, energi, dan permintaan"
                option={attributionOption}
                height={230}
              />
            </div>
          </div>
        </>
      )}
    </div>
  );
}
