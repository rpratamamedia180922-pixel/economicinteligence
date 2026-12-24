import { useEffect, useMemo, useState } from "react";
import * as echarts from "echarts";
import {
  Activity,
  ArrowRight,
  Database,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  TrendingUp,
} from "lucide-react";
import { ChartContainer, ECONOMIST_PALETTE, TERMINAL_CHART_BASE } from "../components/ChartContainer";
import {
  ImfOecdOutlookPanel,
  RealRateCarrySimulator,
  RollingCorrelationPanel,
  ScenarioComparatorPanel,
} from "../components/MacroLabExtras";
import { MonetaryTransmissionPanel } from "../components/MonetaryTransmissionPanel";
import { YieldAndCommodityPanel } from "../components/YieldAndCommodityPanel";
import { ExternalCapitalFlowPanel } from "../components/ExternalCapitalFlowPanel";
import { G20AseanScorecardPanel } from "../components/G20AseanScorecardPanel";
import { FiscalSbnMaturityPanel } from "../components/FiscalSbnMaturityPanel";
import { BankingLiquidityM2Panel, RdgFomcOutlookPanel } from "../components/RdgFomcAndBankingPanel";
import { DurationBetaCalculatorPanel } from "../components/DurationBetaCalculatorPanel";
import { CorporateStressCockpitPanel } from "../components/CorporateStressCockpitPanel";
import { SectorVulnerabilityMatrixPanel } from "../components/SectorVulnerabilityMatrixPanel";
import { ErrorState, KpiCard, LoadingSkeleton, SectionHeader } from "../components/UiPrimitives";
import { apiFetch } from "../lib/apiClient";
import { formatNumber } from "../lib/formatters";
import { PROVENANCE_LABELS, ProvenanceType } from "../lib/macroHubRegistry";
import {
  computeDebtSustainability,
  computeTaylorRuleProxy,
  runMacroShockSimulation,
} from "../engines/macroOsIntelligenceEngine";
import { NavSectionId } from "../store/useAppStore";

interface HubSummary {
  id: string;
  code: string;
  titleId: string;
  titleEn: string;
  shortLabel: string;
  descriptionId: string;
  indicatorCount: number;
  liveApiCount: number;
  referenceCount: number;
  proxyCount: number;
  latestDate: string | null;
  avgQualityScore: number;
  recommendedNav?: string;
  transmissionLinks: Array<{ targetHubId: string; channel: string; typicalLagMonths: string }>;
  coreAnalytics: string[];
  intelligenceFeatures: string[];
  headlineIndicators: Array<{
    code: string;
    name: string;
    latestValue: number | null;
    unit: string;
    delta: number | null;
    provenanceType: ProvenanceType;
  }>;
}

interface HubsPayload {
  totalIndicators: number;
  liveApiIndicators: number;
  verifiedLiveProviders: number;
  totalRegisteredProviders: number;
  hubs: HubSummary[];
}

function ProvenanceTag({ type }: { type: ProvenanceType }) {
  const cfg = PROVENANCE_LABELS[type] ?? PROVENANCE_LABELS.official_reference_cached;
  const cls =
    cfg.tone === "green"
      ? "border-[#146C43]/35 bg-[#ECFDF5] text-[#146C43]"
      : cfg.tone === "blue"
      ? "border-[#006BA2]/35 bg-[#EFF6FF] text-[#006BA2]"
      : cfg.tone === "crimson"
      ? "border-[#E3120B]/35 bg-[#FEF2F2] text-[#B91C1C]"
      : cfg.tone === "amber"
      ? "border-[#B45309]/35 bg-[#FFFBEB] text-[#B45309]"
      : "border-[#D6D1C7] bg-[#F4F1EA] text-[#59554E]";
  return (
    <span className={`font-mono-tabular inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-semibold ${cls}`}>
      {type === "official_live_api" && <span className="anim-live-dot" aria-hidden="true" />}
      {cfg.short}
    </span>
  );
}

export function MacroOsIntelligenceView({
  mode,
  onNavigate,
  onDataSynced,
}: {
  mode: "hub_15_explorer" | "macro_os_lab";
  onNavigate: (nav: NavSectionId) => void;
  onDataSynced?: () => Promise<void>;
}) {
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [syncMsg, setSyncMsg] = useState<string | null>(null);

  // Hub 15 explorer state
  const [hubsData, setHubsData] = useState<HubsPayload | null>(null);
  const [selectedHubId, setSelectedHubId] = useState<string>("hub_15_indonesia");
  const [dossier, setDossier] = useState<any>(null);
  const [dossierLoading, setDossierLoading] = useState(false);

  // Lab state
  const [labData, setLabData] = useState<any>(null);
  const [activeLabTab, setActiveLabTab] = useState<
    | "transmission"
    | "corporate_stress"
    | "sector_matrix"
    | "fiscal_apbn"
    | "rdg_fomc"
    | "banking_m2"
    | "duration_beta"
    | "yield_curve"
    | "commodity_trade"
    | "capital_flow"
    | "g20_scorecard"
    | "regime_recession"
    | "policy_dsa"
    | "shock_sim"
    | "scenario_compare"
    | "rolling_corr"
    | "real_rate_carry"
    | "imf_oecd"
    | "cross_asset"
    | "sources"
  >("transmission");

  // Regime Timeline Play Mode state
  const [regimePlaying, setRegimePlaying] = useState(false);
  const [regimeFrameIdx, setRegimeFrameIdx] = useState(0);
  const [regimeSpeedMs, setRegimeSpeedMs] = useState<900 | 480>(900);

  // Interactive Shock Simulator
  const [shockInput, setShockInput] = useState({
    preset: "stagflation" as "baseline" | "bull" | "bear" | "stagflation" | "custom",
    gdpShockPp: -2.2,
    inflationShockPp: 2.8,
    rateShockBps: 175,
    fxShockPct: 12.5,
    commodityShockPct: 35,
    fiscalPrimaryShockPp: -1.4,
    horizonMonths: 12,
  });
  const [simResult, setSimResult] = useState<any>(null);
  const [simBusy, setSimBusy] = useState(false);

  // Interactive Taylor Rule & DSA
  const [taylorParams, setTaylorParams] = useState({
    neutralRealRate: 2.25,
    targetInflation: 2.5,
    outputGapPct: 0.1,
    inflationWeight: 0.5,
    outputWeight: 0.5,
  });
  const [dsaParams, setDsaParams] = useState({
    initialDebtGdp: 39.2,
    nominalInterestRatePct: 6.46,
    nominalGdpGrowthPct: 7.81,
    primaryBalancePctGdp: -0.15,
  });
  const [policyDsaResult, setPolicyDsaResult] = useState<any>(null);

  const loadHubs = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await apiFetch<HubsPayload>("/api/v1/macro-os/hubs");
      setHubsData(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal memuat 15 Hub Makroekonomi.");
    } finally {
      setLoading(false);
    }
  };

  const loadDossier = async (hubId: string) => {
    setDossierLoading(true);
    try {
      const res = await apiFetch<any>(`/api/v1/macro-os/hubs/${hubId}`);
      setDossier(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal memuat dosir hub.");
    } finally {
      setDossierLoading(false);
    }
  };

  const loadLab = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await apiFetch<any>("/api/v1/macro-os/intelligence");
      setLabData(res);
      setSimResult(res.defaultSimulation);
      setPolicyDsaResult({ taylor: res.taylorRules?.idn, dsa: res.debtSustainability });
      if (res.baselineMacro) {
        setDsaParams((prev) => ({
          ...prev,
          initialDebtGdp: Number(res.baselineMacro.debtGdp.toFixed(1)),
          nominalInterestRatePct: Number(res.baselineMacro.sbn10y.toFixed(2)),
          nominalGdpGrowthPct: Number((res.baselineMacro.gdpYoy + res.baselineMacro.cpiYoy).toFixed(2)),
        }));
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal memuat intelijen makro lintas domain.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (mode === "hub_15_explorer") {
      void loadHubs();
      void loadDossier(selectedHubId);
    } else {
      void loadLab();
    }
  }, [mode]);

  const regimeIdnHistory: any[] = labData?.regimeHistory?.idn ?? [];
  const regimeUsaHistory: any[] = labData?.regimeHistory?.usa ?? [];
  const totalRegimeFrames = Math.max(regimeIdnHistory.length, regimeUsaHistory.length);

  useEffect(() => {
    if (totalRegimeFrames > 0) {
      setRegimeFrameIdx(totalRegimeFrames - 1);
    }
  }, [totalRegimeFrames]);

  useEffect(() => {
    if (!regimePlaying || totalRegimeFrames <= 1) return;
    const timer = window.setInterval(() => {
      setRegimeFrameIdx((prev) => {
        if (prev >= totalRegimeFrames - 1) {
          setRegimePlaying(false);
          return totalRegimeFrames - 1;
        }
        return prev + 1;
      });
    }, regimeSpeedMs);
    return () => window.clearInterval(timer);
  }, [regimePlaying, totalRegimeFrames, regimeSpeedMs]);

  const handleSelectHub = (hubId: string) => {
    setSelectedHubId(hubId);
    void loadDossier(hubId);
  };

  const handleLiveSync = async () => {
    setSyncing(true);
    setSyncMsg(null);
    setErrorMsg(null);
    try {
      const res = await apiFetch<{
        results: Array<{ sourceCode: string; status: string; recordsIngested: number; recordsUpdated: number }>;
      }>("/api/v1/macro-os/sync-live", { method: "POST" });
      const summary = res.results
        .map((r) => `${r.sourceCode}: +${r.recordsIngested}/~${r.recordsUpdated} (${r.status})`)
        .join(" · ");
      setSyncMsg(`Sinkronisasi live API resmi selesai — ${summary}`);
      if (mode === "hub_15_explorer") {
        await loadHubs();
        await loadDossier(selectedHubId);
      } else {
        await loadLab();
      }
      if (onDataSynced) await onDataSynced();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Sinkronisasi live gagal.");
    } finally {
      setSyncing(false);
    }
  };

  const runSimulation = async (overrideInput?: typeof shockInput) => {
    const payload = overrideInput ?? shockInput;
    setSimBusy(true);
    try {
      const res = await apiFetch<any>("/api/v1/macro-os/simulate", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      setSimResult(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Simulasi shock gagal.");
    } finally {
      setSimBusy(false);
    }
  };

  const applyPreset = (preset: "baseline" | "bull" | "bear" | "stagflation") => {
    const map = {
      baseline: { gdpShockPp: 0, inflationShockPp: 0, rateShockBps: 0, fxShockPct: 0, commodityShockPct: 0, fiscalPrimaryShockPp: 0 },
      bull: { gdpShockPp: 0.65, inflationShockPp: -0.45, rateShockBps: -50, fxShockPct: -3.5, commodityShockPct: -8, fiscalPrimaryShockPp: 0.4 },
      bear: { gdpShockPp: -1.1, inflationShockPp: 1.25, rateShockBps: 75, fxShockPct: 6.5, commodityShockPct: 18, fiscalPrimaryShockPp: -0.7 },
      stagflation: { gdpShockPp: -2.2, inflationShockPp: 2.8, rateShockBps: 175, fxShockPct: 12.5, commodityShockPct: 35, fiscalPrimaryShockPp: -1.4 },
    };
    const next = { preset, ...map[preset], horizonMonths: shockInput.horizonMonths };
    setShockInput(next);
    void runSimulation(next);
  };

  const runPolicyDsa = async () => {
    try {
      const res = await apiFetch<any>("/api/v1/macro-os/policy-dsa", {
        method: "POST",
        body: JSON.stringify({ taylor: taylorParams, dsa: dsaParams }),
      });
      setPolicyDsaResult(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal memperbarui Taylor Rule & DSA.");
    }
  };

  // Instant 0ms client-side recomputation using pure macroOsIntelligenceEngine formulas
  const livePolicyDsaResult = useMemo(() => {
    if (!labData?.baselineMacro) return policyDsaResult;
    const base = labData.baselineMacro;
    const taylor = computeTaylorRuleProxy({
      ...taylorParams,
      actualInflation: base.cpiYoy ?? policyDsaResult?.taylor?.actualInflation ?? 2.6,
      actualPolicyRate: base.biRate ?? policyDsaResult?.taylor?.actualPolicyRate ?? 5.75,
    });
    const dsa = computeDebtSustainability(dsaParams);
    return { taylor, dsa };
  }, [labData, policyDsaResult, taylorParams, dsaParams]);

  const liveSimResult = useMemo(() => {
    if (!labData?.baselineMacro) return simResult;
    return runMacroShockSimulation({
      input: shockInput,
      baseline: labData.baselineMacro,
    });
  }, [labData, simResult, shockInput]);

  // Charts
  const dossierChartOption = useMemo<echarts.EChartsCoreOption | null>(() => {
    if (!dossier?.indicators?.length) return null;
    const topInds = dossier.indicators.slice(0, 3);
    const firstSeries = dossier.seriesByCode?.[topInds[0].code] ?? [];
    if (!firstSeries.length) return null;
    return {
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { color: "#4A4640", fontSize: 11 } },
      grid: { top: 36, left: 48, right: 20, bottom: 26, containLabel: true },
      xAxis: {
        type: "category",
        data: firstSeries.map((p: any) => p.date),
        axisLabel: { color: "#59554E", fontSize: 10 },
        axisLine: { lineStyle: { color: "#D6D1C7" } },
      },
      yAxis: {
        type: "value",
        scale: true,
        splitLine: { lineStyle: { color: "#D6D1C7", type: "dashed" } },
        axisLabel: { color: "#59554E", fontSize: 10 },
      },
      series: topInds.map((ind: any, idx: number) => ({
        name: ind.code,
        type: "line",
        smooth: 0.25,
        data: (dossier.seriesByCode?.[ind.code] ?? []).map((p: any) => p.value),
        lineStyle: { color: ECONOMIST_PALETTE[idx % ECONOMIST_PALETTE.length], width: 2.2 },
        itemStyle: { color: ECONOMIST_PALETTE[idx % ECONOMIST_PALETTE.length] },
      })),
    };
  }, [dossier]);

  const regimeMatrixOption = useMemo<echarts.EChartsCoreOption | null>(() => {
    if (!labData?.regimes) return null;
    const { idn, usa } = labData.regimes;
    const idnSlice = regimeIdnHistory.slice(0, Math.min(regimeFrameIdx + 1, regimeIdnHistory.length));
    const usaSlice = regimeUsaHistory.slice(0, Math.min(regimeFrameIdx + 1, regimeUsaHistory.length));
    const curIdn = idnSlice[idnSlice.length - 1];
    const curUsa = usaSlice[usaSlice.length - 1];

    const idnPoint = curIdn
      ? { name: `IDN (${curIdn.period}): ${curIdn.regime}`, value: [curIdn.x, curIdn.y], itemStyle: { color: "#E3120B" } }
      : { name: `IDN: ${idn.regime}`, value: [idn.quadrantX, idn.quadrantY], itemStyle: { color: "#E3120B" } };
    const usaPoint = curUsa
      ? { name: `USA (${curUsa.period}): ${curUsa.regime}`, value: [curUsa.x, curUsa.y], itemStyle: { color: "#006BA2" } }
      : { name: `USA: ${usa.regime}`, value: [usa.quadrantX, usa.quadrantY], itemStyle: { color: "#006BA2" } };

    return {
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { color: "#4A4640", fontSize: 11 } },
      grid: { top: 38, left: 52, right: 32, bottom: 44 },
      xAxis: {
        type: "value",
        name: "Skor Pertumbuhan vs Target",
        nameLocation: "middle",
        nameGap: 26,
        min: -2.5,
        max: 2.5,
        splitLine: { lineStyle: { color: "#D6D1C7", type: "dashed" } },
      },
      yAxis: {
        type: "value",
        name: "Skor Inflasi vs Target",
        min: -2.5,
        max: 2.5,
        splitLine: { lineStyle: { color: "#D6D1C7", type: "dashed" } },
      },
      tooltip: {
        trigger: "item",
        backgroundColor: "#FFFFFF",
        borderColor: "#121212",
        textStyle: { color: "#121212", fontSize: 11 },
      },
      series: [
        ...(idnSlice.length > 1
          ? [{
              name: "Jejak IDN",
              type: "line",
              smooth: 0.25,
              showSymbol: true,
              symbolSize: 5,
              data: idnSlice.map((p) => [p.x, p.y]),
              lineStyle: { color: "rgba(227,18,11,0.45)", width: 2, type: "dashed" },
              itemStyle: { color: "rgba(227,18,11,0.55)" },
            }]
          : []),
        ...(usaSlice.length > 1
          ? [{
              name: "Jejak USA",
              type: "line",
              smooth: 0.25,
              showSymbol: true,
              symbolSize: 5,
              data: usaSlice.map((p) => [p.x, p.y]),
              lineStyle: { color: "rgba(0,107,162,0.45)", width: 2, type: "dashed" },
              itemStyle: { color: "rgba(0,107,162,0.55)" },
            }]
          : []),
        {
          name: "Posisi Aktif",
          type: "effectScatter",
          rippleEffect: { brushType: "stroke", scale: 2.2, period: 3.5 },
          symbolSize: 22,
          label: { show: true, position: "top", formatter: "{b}", color: "#121212", fontWeight: 700, fontSize: 10 },
          markLine: {
            silent: true,
            symbol: "none",
            lineStyle: { color: "#121212", type: "solid", width: 1.2 },
            data: [{ xAxis: 0 }, { yAxis: 0.35 }],
          },
          markArea: {
            silent: true,
            label: { show: true, fontSize: 10, fontWeight: 700, color: "#59554E" },
            data: [
              [{ name: "Overheating (Tumbuh + Inflasi ↑)", coord: [0, 0.35], itemStyle: { color: "rgba(180,83,9,0.05)" } }, { coord: [2.5, 2.5] }],
              [{ name: "Stagflasi (Melambat + Inflasi ↑)", coord: [-2.5, 0.35], itemStyle: { color: "rgba(227,18,11,0.05)" } }, { coord: [0, 2.5] }],
              [{ name: "Goldilocks (Tumbuh + Inflasi ↓)", coord: [0, -2.5], itemStyle: { color: "rgba(20,108,67,0.05)" } }, { coord: [2.5, 0.35] }],
              [{ name: "Pendinginan / Deflasi", coord: [-2.5, -2.5], itemStyle: { color: "rgba(0,107,162,0.05)" } }, { coord: [0, 0.35] }],
            ],
          },
          data: [idnPoint, usaPoint],
        },
      ],
    };
  }, [labData, regimeIdnHistory, regimeUsaHistory, regimeFrameIdx]);

  const dsaChartOption = useMemo<echarts.EChartsCoreOption | null>(() => {
    const projs = livePolicyDsaResult?.dsa?.projections;
    if (!projs?.length) return null;
    return {
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { color: "#4A4640", fontSize: 11 } },
      grid: { top: 36, left: 48, right: 20, bottom: 26, containLabel: true },
      xAxis: { type: "category", data: projs.map((p: any) => String(p.year)), axisLabel: { color: "#59554E" } },
      yAxis: { type: "value", name: "% PDB", scale: true, splitLine: { lineStyle: { color: "#D6D1C7", type: "dashed" } } },
      series: [
        {
          name: "Baseline",
          type: "line",
          smooth: 0.2,
          data: projs.map((p: any) => p.baselineDebtGdp),
          lineStyle: { color: "#121212", width: 2.8 },
          itemStyle: { color: "#121212" },
          markLine: {
            silent: true,
            symbol: "none",
            lineStyle: { type: "dashed", color: "#B91C1C", width: 1.5 },
            data: [
              {
                yAxis: 60,
                label: {
                  formatter: "Batas UU Keuangan Negara 60% PDB",
                  position: "insideEndTop",
                  color: "#B91C1C",
                  fontSize: 10,
                  fontWeight: 700,
                },
              },
            ],
          },
        },
        { name: "Stress (+175bps r, -1.5pp g)", type: "line", smooth: 0.2, data: projs.map((p: any) => p.stressDebtGdp), lineStyle: { color: "#E3120B", width: 2.2, type: "dashed" }, areaStyle: { color: "rgba(227,18,11,0.06)" }, itemStyle: { color: "#E3120B" } },
        { name: "Konsolidasi Fiskal", type: "line", smooth: 0.2, data: projs.map((p: any) => p.consolidationDebtGdp), lineStyle: { color: "#006BA2", width: 2.2 }, itemStyle: { color: "#006BA2" } },
      ],
    };
  }, [livePolicyDsaResult]);

  const hubCoverageOption = useMemo<echarts.EChartsCoreOption | null>(() => {
    if (!hubsData?.hubs?.length) return null;
    const hubs = hubsData.hubs;
    return {
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { color: "#4A4640", fontSize: 11 } },
      tooltip: {
        ...TERMINAL_CHART_BASE.tooltip,
        trigger: "axis",
        axisPointer: { type: "shadow" },
      },
      grid: { top: 34, left: 16, right: 16, bottom: 48, containLabel: true },
      xAxis: {
        type: "category",
        data: hubs.map((h) => h.code.replace("HUB ", "H")),
        axisLine: { lineStyle: { color: "#D6D1C7" } },
        axisLabel: { color: "#59554E", fontSize: 10 },
      },
      yAxis: {
        type: "value",
        name: "Seri",
        nameTextStyle: { color: "#59554E", fontSize: 10 },
        splitLine: { lineStyle: { color: "#D6D1C7", type: "dashed" } },
        axisLabel: { color: "#59554E", fontSize: 10 },
      },
      series: [
        {
          name: "Live API",
          type: "bar",
          stack: "prov",
          barMaxWidth: 26,
          itemStyle: { color: "#146C43" },
          data: hubs.map((h) => ({ value: h.liveApiCount, hubId: h.id })),
        },
        {
          name: "Referensi Resmi",
          type: "bar",
          stack: "prov",
          barMaxWidth: 26,
          itemStyle: { color: "#006BA2" },
          data: hubs.map((h) => ({ value: h.referenceCount, hubId: h.id })),
        },
        {
          name: "Proxy / Model",
          type: "bar",
          stack: "prov",
          barMaxWidth: 26,
          itemStyle: { color: "#B45309" },
          data: hubs.map((h) => ({ value: h.proxyCount, hubId: h.id })),
        },
      ],
    };
  }, [hubsData]);

  const recessionContribOption = useMemo<echarts.EChartsCoreOption | null>(() => {
    const items = labData?.recessionProbability?.contributions;
    if (!items?.length) return null;
    const ordered = [...items].reverse();
    return {
      ...TERMINAL_CHART_BASE,
      tooltip: {
        ...TERMINAL_CHART_BASE.tooltip,
        trigger: "axis",
        axisPointer: { type: "shadow" },
        valueFormatter: (v: unknown) => (typeof v === "number" ? `${v >= 0 ? "+" : ""}${v.toFixed(2)} logit` : "—"),
      },
      grid: { top: 16, left: 16, right: 36, bottom: 26, containLabel: true },
      xAxis: {
        type: "value",
        name: "Skor Risiko",
        nameLocation: "middle",
        nameGap: 20,
        nameTextStyle: { color: "#59554E", fontSize: 10 },
        splitLine: { lineStyle: { color: "#D6D1C7", type: "dashed" } },
        axisLabel: { color: "#59554E", fontSize: 10 },
      },
      yAxis: {
        type: "category",
        data: ordered.map((c: any) => c.factor),
        axisLine: { lineStyle: { color: "#D6D1C7" } },
        axisLabel: { color: "#121212", fontSize: 10 },
      },
      series: [
        {
          name: "Kontribusi Logit",
          type: "bar",
          barMaxWidth: 18,
          data: ordered.map((c: any) => ({
            value: c.score ?? 0,
            itemStyle: {
              color: (c.score ?? 0) >= 0 ? "#E3120B" : "#146C43",
              borderRadius: (c.score ?? 0) >= 0 ? [0, 3, 3, 0] : [3, 0, 0, 3],
            },
          })),
          label: {
            show: true,
            position: "right",
            formatter: (p: any) => `${p.value >= 0 ? "+" : ""}${Number(p.value).toFixed(2)}`,
            color: "#121212",
            fontSize: 10,
            fontFamily: "IBM Plex Mono",
          },
        },
      ],
    };
  }, [labData]);

  const shockDeltaOption = useMemo<echarts.EChartsCoreOption | null>(() => {
    const deltas = liveSimResult?.deltas;
    if (!deltas?.length) return null;
    const pctShift = deltas.map((d: any) => {
      const denom = Math.abs(d.baseline) > 0.001 ? Math.abs(d.baseline) : 1;
      const pct = Number((((d.shocked - d.baseline) / denom) * 100).toFixed(1));
      return {
        label: d.indicator,
        pct,
        delta: d.delta,
        unit: d.unit,
      };
    });
    return {
      ...TERMINAL_CHART_BASE,
      tooltip: {
        ...TERMINAL_CHART_BASE.tooltip,
        trigger: "axis",
        axisPointer: { type: "shadow" },
        formatter: (params: any) => {
          const item = Array.isArray(params) ? params[0] : params;
          const meta = pctShift[item.dataIndex];
          return `<b>${meta.label}</b><br/>Pergeseran relatif: <b>${meta.pct >= 0 ? "+" : ""}${meta.pct}%</b><br/>Delta absolut: ${meta.delta >= 0 ? "+" : ""}${formatNumber(meta.delta)} ${meta.unit}`;
        },
      },
      grid: { top: 20, left: 16, right: 32, bottom: 26, containLabel: true },
      xAxis: {
        type: "category",
        data: pctShift.map((p: any) => p.label),
        axisLine: { lineStyle: { color: "#D6D1C7" } },
        axisLabel: { color: "#59554E", fontSize: 10, interval: 0, rotate: 14 },
      },
      yAxis: {
        type: "value",
        name: "% vs Base",
        nameTextStyle: { color: "#59554E", fontSize: 10 },
        splitLine: { lineStyle: { color: "#D6D1C7", type: "dashed" } },
        axisLabel: { color: "#59554E", fontSize: 10 },
      },
      series: [
        {
          name: "Pergeseran Shock (%)",
          type: "bar",
          barMaxWidth: 32,
          data: pctShift.map((p: any) => ({
            value: p.pct,
            itemStyle: {
              color: p.pct >= 0 ? "#006BA2" : "#E3120B",
              borderRadius: p.pct >= 0 ? [3, 3, 0, 0] : [0, 0, 3, 3],
            },
          })),
          label: {
            show: true,
            position: "top",
            formatter: (p: any) => `${p.value >= 0 ? "+" : ""}${p.value}%`,
            color: "#121212",
            fontSize: 10,
            fontFamily: "IBM Plex Mono",
          },
        },
      ],
    };
  }, [liveSimResult]);

  const crossAssetHeatmapOption = useMemo<echarts.EChartsCoreOption | null>(() => {
    const rows = labData?.crossAsset;
    if (!rows?.length) return null;
    const factors = ["USD/IDR", "BI Rate", "CPI IDN", "Brent", "UST 10Y"];
    const assets = rows.map((r: any) => r.assetCode);
    const data: Array<[number, number, number]> = [];
    rows.forEach((r: any, yIdx: number) => {
      const vals = [r.corrToFx, r.corrToBiRate, r.corrToCpi, r.corrToBrent, r.corrToUst10y];
      vals.forEach((v, xIdx) => {
        if (typeof v === "number" && Number.isFinite(v)) {
          data.push([xIdx, yIdx, Number(v.toFixed(2))]);
        }
      });
    });
    if (!data.length) return null;
    return {
      backgroundColor: "transparent",
      tooltip: {
        position: "top",
        backgroundColor: "#FFFFFF",
        borderColor: "#121212",
        borderWidth: 1,
        textStyle: { color: "#121212", fontSize: 11 },
        formatter: (p: any) => {
          const [x, y, val] = p.data;
          return `<b>${assets[y]} vs ${factors[x]}</b><br/>Korelasi Pearson: <b>${val >= 0 ? "+" : ""}${val}</b>`;
        },
      },
      grid: { top: 18, bottom: 32, left: 108, right: 18 },
      xAxis: {
        type: "category",
        data: factors,
        axisLabel: { color: "#59554E", fontSize: 11 },
        axisLine: { lineStyle: { color: "#D6D1C7" } },
      },
      yAxis: {
        type: "category",
        data: assets,
        axisLabel: { color: "#121212", fontSize: 10, fontFamily: "IBM Plex Mono" },
        axisLine: { lineStyle: { color: "#D6D1C7" } },
      },
      visualMap: {
        min: -1,
        max: 1,
        show: false,
        inRange: { color: ["#F3C2C0", "#F7F5F0", "#B8D7E8"] },
      },
      series: [
        {
          type: "heatmap",
          data,
          label: { show: true, color: "#121212", fontSize: 11, fontFamily: "IBM Plex Mono" },
          itemStyle: { borderColor: "#FFFFFF", borderWidth: 2 },
        },
      ],
    };
  }, [labData]);

  const sourceStatusOption = useMemo<echarts.EChartsCoreOption | null>(() => {
    const sources = labData?.dataSources;
    if (!sources?.length) return null;
    const counts = new Map<string, number>();
    for (const s of sources) {
      counts.set(s.runtimeStatus, (counts.get(s.runtimeStatus) ?? 0) + 1);
    }
    const labelMap: Record<string, { label: string; color: string }> = {
      live_verified: { label: "Live Verified", color: "#146C43" },
      auth_required: { label: "Auth / API Key", color: "#B45309" },
      waf_blocked_403: { label: "WAF Blocked 403", color: "#B91C1C" },
      manual_csv_reference: { label: "Manual CSV / Ref", color: "#006BA2" },
    };
    const data = Array.from(counts.entries()).map(([status, value]) => ({
      name: labelMap[status]?.label ?? status.replace(/_/g, " "),
      value,
      itemStyle: { color: labelMap[status]?.color ?? "#66625A" },
    }));
    return {
      backgroundColor: "transparent",
      tooltip: {
        trigger: "item",
        backgroundColor: "#FFFFFF",
        borderColor: "#121212",
        borderWidth: 1,
        textStyle: { color: "#121212", fontSize: 11 },
        formatter: "{b}: <b>{c}</b> provider ({d}%)",
      },
      legend: { bottom: 0, textStyle: { color: "#4A4640", fontSize: 11 } },
      series: [
        {
          name: "Status Provider",
          type: "pie",
          radius: ["46%", "72%"],
          center: ["50%", "44%"],
          label: { show: true, formatter: "{c}", color: "#121212", fontSize: 11, fontFamily: "IBM Plex Mono" },
          itemStyle: { borderColor: "#FFFFFF", borderWidth: 2 },
          data,
        },
      ],
    };
  }, [labData]);

  if (loading && !hubsData && !labData) {
    return <LoadingSkeleton rows={6} />;
  }

  // =========================================================================
  // VIEW A: 15-HUB MACROECONOMIC INTELLIGENCE EXPLORER
  // =========================================================================
  if (mode === "hub_15_explorer") {
    return (
      <div className="space-y-4">
        <SectionHeader
          title="Arsitektur 15 Hub Intelijen Makroekonomi"
          subtitle="Fondasi data kanonis terpadu mencakup ekonomi global, inflasi, moneter, tenaga kerja, kredit, fiskal, perdagangan, valas, komoditas, sentimen, risiko, proyeksi, rezim, lintas aset, dan dosir Indonesia."
          actions={
            <button
              type="button"
              disabled={syncing}
              onClick={handleLiveSync}
              className="btn-red-gradient inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-semibold disabled:opacity-50 whitespace-nowrap"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`} aria-hidden="true" />
              {syncing ? "Menyinkronkan..." : "Sync Live (World Bank + ECB)"}
            </button>
          }
        />

        {errorMsg && <ErrorState message={errorMsg} />}
        {syncMsg && <div className="glass-bento glass-bento-info px-4 py-3 text-xs text-[#006BA2]">{syncMsg}</div>}

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <KpiCard title="Total Domain Hub Aktif" value="15 Hub" meta={["Arsitektur Terpadu", "Zero Duplication"]} />
          <KpiCard
            title="Total Indikator Kanonis"
            value={`${hubsData?.totalIndicators ?? 0}`}
            meta={["Domestik & Global", "PostgreSQL"]}
          />
          <KpiCard
            title="Seri Terhubung Live API"
            value={`${hubsData?.liveApiIndicators ?? 0}`}
            meta={["World Bank v2", "ECB Frankfurter"]}
          />
          <KpiCard
            title="Provider Terverifikasi Live"
            value={`${hubsData?.verifiedLiveProviders ?? 0} / ${hubsData?.totalRegisteredProviders ?? 19}`}
            meta={["Status Jujur", "Tanpa Mock API"]}
          />
        </div>

        <ChartContainer
          title="Peta Cakupan & Provenance 15 Hub Makroekonomi (Klik Batang untuk Buka Dosir)"
          subtitle="Komposisi seri Live API (Hijau), Referensi Resmi (Biru), dan Proxy/Model (Kuning) di setiap hub"
          option={hubCoverageOption}
          height={230}
          onChartClick={(params) => {
            const hubId = params?.data?.hubId;
            if (typeof hubId === "string" && hubId) {
              handleSelectHub(hubId);
            }
          }}
        />

        {/* 15 Hub Bento Grid */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {hubsData?.hubs.map((hub) => {
            const active = selectedHubId === hub.id;
            return (
              <button
                key={hub.id}
                type="button"
                onClick={() => handleSelectHub(hub.id)}
                className={`glass-bento flex flex-col justify-between p-3.5 text-left transition-all ${
                  active ? "ring-2 ring-[#E3120B] bg-white/95" : ""
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-tabular text-[10px] font-bold text-[#E3120B]">{hub.code}</span>
                    <span className="font-mono-tabular text-[10px] text-[#59554E]">{hub.indicatorCount} seri</span>
                  </div>
                  <div className="mt-1 font-serif text-xs font-bold leading-snug text-[#121212]">
                    {hub.shortLabel}
                  </div>
                  <div className="mt-1.5 space-y-1">
                    {hub.headlineIndicators.slice(0, 2).map((hi) => (
                      <div key={hi.code} className="flex items-center justify-between gap-1 text-[10px]">
                        <span className="truncate text-[#59554E]">{hi.code.replace("IDN_", "")}</span>
                        <span className="font-mono-tabular font-semibold text-[#121212]">
                          {hi.latestValue !== null ? formatNumber(hi.latestValue, 1) : "—"}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="mt-2.5 flex items-center justify-between border-t border-[#EDE9E0] pt-2 text-[10px]">
                  <span className="text-[#146C43] font-medium">{hub.liveApiCount} live</span>
                  <span className="font-mono-tabular text-[#59554E]">Q:{hub.avgQualityScore}</span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Deep Hub Dossier Panel */}
        <div className="glass-bento p-5">
          {dossierLoading && !dossier ? (
            <LoadingSkeleton rows={4} />
          ) : dossier?.hub ? (
            <div key={dossier.hub.id} className="anim-view-enter space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#D6D1C7] pb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono-tabular rounded bg-[#E3120B] px-2 py-0.5 text-[10px] font-bold text-white">
                      {dossier.hub.code}
                    </span>
                    <h3 className="font-serif text-lg font-bold text-[#121212]">{dossier.hub.titleId}</h3>
                  </div>
                  <p className="mt-1 max-w-3xl text-xs text-[#59554E]">{dossier.hub.descriptionId}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onNavigate("macro_os_lab")}
                    className="inline-flex items-center gap-1 rounded-md border border-[#D6D1C7] bg-white/85 px-3 py-1.5 text-xs font-medium text-[#121212] hover:border-[#E3120B]"
                  >
                    Intelligence Lab <ArrowRight className="h-3 w-3" />
                  </button>
                  {dossier.hub.recommendedNav && (
                    <button
                      type="button"
                      onClick={() => onNavigate(dossier.hub.recommendedNav as NavSectionId)}
                      className="btn-red-gradient inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-xs font-semibold"
                    >
                      Buka Workspace Terkait
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                <div className="lg:col-span-7">
                  <ChartContainer
                    title={`Tren Utama ${dossier.hub.shortLabel}`}
                    subtitle="Grafik seri waktu kanonis langsung dari database"
                    option={dossierChartOption}
                    height={250}
                    loading={dossierLoading}
                  />
                </div>
                <div className="space-y-3 lg:col-span-5">
                  <div className="rounded-lg border border-[#D6D1C7]/80 bg-white/65 p-3.5">
                    <h4 className="text-xs font-bold text-[#121212]">Jalur Transmisi Makro</h4>
                    <div className="mt-2 space-y-2">
                      {dossier.hub.transmissionLinks.map((lnk: any, i: number) => (
                        <div key={i} className="text-[11px] text-[#3F3D39]">
                          <span className="font-mono-tabular font-semibold text-[#E3120B]">
                            → {lnk.targetHubId.replace("hub_", "HUB ").replace(/_/g, " ").toUpperCase()} ({lnk.typicalLagMonths})
                          </span>
                          <p className="text-[#59554E]">{lnk.channel}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="rounded-lg border border-[#D6D1C7]/80 bg-white/65 p-3.5">
                    <h4 className="text-xs font-bold text-[#121212]">Dokumentasi Sumber Data Hub</h4>
                    <div className="mt-2 space-y-1.5">
                      {dossier.sources.map((src: any) => (
                        <div key={src.code} className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="truncate font-medium text-[#121212]">{src.name}</span>
                          <span
                            className={`font-mono-tabular shrink-0 rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
                              src.runtimeStatus === "live_verified"
                                ? "border-[#146C43]/35 bg-[#ECFDF5] text-[#146C43]"
                                : src.runtimeStatus === "waf_blocked_403"
                                ? "border-[#B91C1C]/35 bg-[#FEF2F2] text-[#B91C1C]"
                                : "border-[#D6D1C7] bg-[#F4F1EA] text-[#59554E]"
                            }`}
                          >
                            {src.runtimeStatus.toUpperCase()}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#D6D1C7] text-[#59554E]">
                    <tr>
                      <th className="py-2 pr-3">Kode</th>
                      <th className="py-2 pr-3">Indikator</th>
                      <th className="py-2 pr-3">Negara</th>
                      <th className="py-2 pr-3 text-right">Terbaru</th>
                      <th className="py-2 pr-3 text-right">Perubahan</th>
                      <th className="py-2 pr-3">Periode</th>
                      <th className="py-2 pr-3">Sumber</th>
                      <th className="py-2">Status Provenance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#D6D1C7]/50">
                    {dossier.indicators.map((ind: any) => (
                      <tr key={ind.code} className="hover:bg-white/60">
                        <td className="font-mono-tabular py-2 pr-3 font-semibold text-[#E3120B]">{ind.code}</td>
                        <td className="py-2 pr-3 text-[#121212]">{ind.name}</td>
                        <td className="py-2 pr-3 text-[#59554E]">{ind.countryCode}</td>
                        <td className="font-mono-tabular py-2 pr-3 text-right font-semibold text-[#121212]">
                          {ind.latestValue !== null ? `${formatNumber(ind.latestValue)} ${ind.unit}` : "—"}
                        </td>
                        <td
                          className={`font-mono-tabular py-2 pr-3 text-right ${
                            ind.delta === null ? "text-[#59554E]" : ind.delta >= 0 ? "text-[#006BA2]" : "text-[#B91C1C]"
                          }`}
                        >
                          {ind.delta !== null ? `${ind.delta >= 0 ? "+" : ""}${ind.delta.toFixed(2)}` : "—"}
                        </td>
                        <td className="font-mono-tabular py-2 pr-3 text-[#59554E]">{ind.latestDate ?? "—"}</td>
                        <td className="py-2 pr-3 text-[#59554E]">{ind.sourceCode}</td>
                        <td className="py-2">
                          <ProvenanceTag type={ind.provenanceType} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    );
  }

  // =========================================================================
  // VIEW B: MACRO OS OUT-OF-THE-BOX INTELLIGENCE LAB
  // =========================================================================
  const labTabs = [
    { id: "transmission", label: "Peta Transmisi Moneter" },
    { id: "corporate_stress", label: "Kokpit Stres Perusahaan" },
    { id: "sector_matrix", label: "Matriks Kerentanan Sektor" },
    { id: "fiscal_apbn", label: "APBN & Jatuh Tempo SBN" },
    { id: "rdg_fomc", label: "Proyeksi RDG & FOMC" },
    { id: "banking_m2", label: "Likuiditas M2 & Kredit" },
    { id: "duration_beta", label: "Kalkulator Durasi & Beta" },
    { id: "capital_flow", label: "Arus Modal & Eksternal" },
    { id: "g20_scorecard", label: "Scorecard G20 & ASEAN" },
    { id: "yield_curve", label: "Kurva Yield SBN vs UST" },
    { id: "commodity_trade", label: "Komoditas & Neraca Dagang" },
    { id: "regime_recession", label: "Regime & Recession" },
    { id: "policy_dsa", label: "Taylor Rule & DSA" },
    { id: "shock_sim", label: "Macro Shock Simulator" },
    { id: "scenario_compare", label: "Bull vs Base vs Bear" },
    { id: "rolling_corr", label: "Korelasi Bergulir" },
    { id: "real_rate_carry", label: "Real Rate & Carry" },
    { id: "imf_oecd", label: "IMF WEO & OECD Live" },
    { id: "cross_asset", label: "Cross-Asset Sensitivity" },
    { id: "sources", label: `Data Source Registry (${labData?.dataSources?.length ?? 0})` },
  ] as const;

  return (
    <div className="space-y-4">
      <SectionHeader
        title="Macro Intelligence Lab — Lintas Domain & Provenance"
        subtitle="Transmission Graph, Growth-Inflation Regime Matrix, Recession Probability Proxy, Taylor Rule, Sovereign Debt Sustainability, Macro Shock Simulator, Cross-Asset Sensitivity, dan Registry 19 Provider Resmi."
        actions={
          <button
            type="button"
            disabled={syncing}
            onClick={handleLiveSync}
            className="btn-red-gradient inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-semibold disabled:opacity-50 whitespace-nowrap"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`} aria-hidden="true" />
            {syncing ? "Sync..." : "Sync Live Data"}
          </button>
        }
      />

      {errorMsg && <ErrorState message={errorMsg} />}
      {syncMsg && <div className="glass-bento glass-bento-info px-4 py-3 text-xs text-[#006BA2]">{syncMsg}</div>}

      <div className="flex flex-wrap gap-1.5">
        {labTabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveLabTab(t.id)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-all ${
              activeLabTab === t.id
                ? "btn-red-gradient"
                : "border border-[#D6D1C7] bg-white/80 text-[#3F3D39] hover:border-[#E3120B]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: INTERACTIVE MONETARY POLICY TRANSMISSION GRAPH */}
      {activeLabTab === "transmission" && labData?.baselineMacro && labData?.transmission && (
        <div key="lab-transmission" className="anim-view-enter">
          <MonetaryTransmissionPanel
            baselineMacro={labData.baselineMacro}
            transmission={labData.transmission}
          />
        </div>
      )}

      {activeLabTab === "corporate_stress" && (
        <div key="lab-corporate-stress" className="anim-view-enter">
          <CorporateStressCockpitPanel />
        </div>
      )}

      {activeLabTab === "sector_matrix" && (
        <div key="lab-sector-matrix" className="anim-view-enter">
          <SectorVulnerabilityMatrixPanel />
        </div>
      )}

      {activeLabTab === "yield_curve" && (
        <div key="lab-yield-curve" className="anim-view-enter">
          <YieldAndCommodityPanel section="yield_curve" />
        </div>
      )}

      {activeLabTab === "commodity_trade" && (
        <div key="lab-commodity-trade" className="anim-view-enter">
          <YieldAndCommodityPanel section="commodity_trade" />
        </div>
      )}

      {activeLabTab === "capital_flow" && (
        <div key="lab-capital-flow" className="anim-view-enter">
          <ExternalCapitalFlowPanel />
        </div>
      )}

      {activeLabTab === "g20_scorecard" && (
        <div key="lab-g20-scorecard" className="anim-view-enter">
          <G20AseanScorecardPanel />
        </div>
      )}

      {activeLabTab === "fiscal_apbn" && labData?.baselineMacro && labData?.seriesByCode && (
        <div key="lab-fiscal-apbn" className="anim-view-enter">
          <FiscalSbnMaturityPanel
            seriesByCode={labData.seriesByCode}
            baselineMacro={labData.baselineMacro}
          />
        </div>
      )}

      {activeLabTab === "rdg_fomc" && labData?.baselineMacro && labData?.seriesByCode && (
        <div key="lab-rdg-fomc" className="anim-view-enter">
          <RdgFomcOutlookPanel
            baselineMacro={labData.baselineMacro}
            seriesByCode={labData.seriesByCode}
          />
        </div>
      )}

      {activeLabTab === "banking_m2" && labData?.seriesByCode && (
        <div key="lab-banking-m2" className="anim-view-enter">
          <BankingLiquidityM2Panel seriesByCode={labData.seriesByCode} />
        </div>
      )}

      {activeLabTab === "duration_beta" && labData?.baselineMacro && (
        <div key="lab-duration-beta" className="anim-view-enter">
          <DurationBetaCalculatorPanel biRate={labData.baselineMacro.biRate} />
        </div>
      )}

      {/* TAB 2: REGIME & RECESSION */}
      {activeLabTab === "regime_recession" && labData && (
        <div key="lab-regime" className="anim-view-enter space-y-4">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="space-y-2.5 lg:col-span-7">
              <ChartContainer
                title="Growth–Inflation Regime Matrix (Timeline Play Mode)"
                subtitle="Saksikan pergerakan kuadran pertumbuhan–inflasi Indonesia & AS secara historis dari data PostgreSQL"
                option={regimeMatrixOption}
                height={340}
              />
              {totalRegimeFrames > 1 && (
                <div className="glass-bento flex flex-wrap items-center gap-3 px-3.5 py-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (!regimePlaying && regimeFrameIdx >= totalRegimeFrames - 1) {
                        setRegimeFrameIdx(0);
                      }
                      setRegimePlaying((p) => !p);
                    }}
                    className="btn-red-gradient inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold"
                  >
                    {regimePlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                    {regimePlaying ? "Jeda" : "Play Timeline"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRegimePlaying(false);
                      setRegimeFrameIdx(0);
                    }}
                    title="Ulangi dari periode awal"
                    className="rounded-md border border-[#D6D1C7] bg-white/85 p-1.5 text-[#59554E] hover:border-[#E3120B] hover:text-[#E3120B]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                  <input
                    type="range"
                    min={0}
                    max={totalRegimeFrames - 1}
                    value={regimeFrameIdx}
                    onChange={(e) => {
                      setRegimePlaying(false);
                      setRegimeFrameIdx(Number(e.target.value));
                    }}
                    aria-label="Timeline periode rezim makro"
                    className="min-w-[140px] flex-1 accent-[#E3120B]"
                  />
                  <span className="font-mono-tabular rounded border border-[#D6D1C7] bg-white px-2 py-0.5 text-[11px] font-bold text-[#121212]">
                    {regimeIdnHistory[Math.min(regimeFrameIdx, regimeIdnHistory.length - 1)]?.period ?? "—"}
                  </span>
                  <button
                    type="button"
                    onClick={() => setRegimeSpeedMs((s) => (s === 480 ? 900 : 480))}
                    className="font-mono-tabular rounded border border-[#D6D1C7] bg-white/85 px-2 py-1 text-[10px] font-semibold text-[#59554E] hover:border-[#006BA2] hover:text-[#006BA2]"
                  >
                    {regimeSpeedMs === 480 ? "2x" : "1x"}
                  </button>
                </div>
              )}
            </div>
            <div className="space-y-3 lg:col-span-5">
              <div className="glass-bento p-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-serif text-sm font-bold text-[#121212]">Probabilitas Resesi (IDN Proxy)</h3>
                  <ProvenanceTag type="proxy" />
                </div>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="font-mono-tabular text-3xl font-bold text-[#E3120B]">
                    {labData.recessionProbability.probabilityPct}%
                  </span>
                  <span className="text-xs font-semibold text-[#59554E]">
                    Band: {labData.recessionProbability.riskBand}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-[#59554E]">{labData.recessionProbability.methodologyNote}</p>
                <div className="mt-3 space-y-1.5">
                  {labData.recessionProbability.contributions.map((c: any, idx: number) => (
                    <div key={idx} className="flex items-center justify-between border-t border-[#EDE9E0] pt-1.5 text-[11px]">
                      <span className="text-[#3F3D39]">{c.factor}</span>
                      <span className="font-mono-tabular font-semibold text-[#121212]">{c.note}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="glass-bento p-4">
                <h4 className="text-xs font-bold text-[#121212]">Sinyal Kejutan Ekonomi Terbaru</h4>
                <div className="mt-2 space-y-1.5">
                  {labData.surpriseSignals.slice(0, 6).map((s: any) => (
                    <div key={s.code} className="flex items-center justify-between text-[11px]">
                      <span className="font-mono-tabular text-[#59554E]">{s.code}</span>
                      <span
                        className={`font-mono-tabular font-semibold ${
                          (s.surprise ?? 0) >= 0 ? "text-[#006BA2]" : "text-[#B91C1C]"
                        }`}
                      >
                        {(s.surprise ?? 0) >= 0 ? "+" : ""}
                        {s.surprise} {s.unit}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <ChartContainer
            title="Dekomposisi Kontribusi Faktor Probabilitas Resesi"
            subtitle="Skor merah mendorong risiko resesi lebih tinggi · Skor hijau menahan risiko resesi"
            option={recessionContribOption}
            height={230}
          />
        </div>
      )}

      {/* TAB 3: TAYLOR RULE & SOVEREIGN DSA */}
      {activeLabTab === "policy_dsa" && livePolicyDsaResult && (
        <div key="lab-policy" className="anim-view-enter grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="glass-bento space-y-3.5 p-4 lg:col-span-5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="font-serif text-sm font-bold text-[#121212]">Central Bank Reaction Function (Taylor Rule)</h3>
                <p className="text-[10px] text-[#146C43] font-semibold">Live 0ms — geser slider untuk pembaruan instan</p>
              </div>
              <ProvenanceTag type="model_derived" />
            </div>
            <p className="font-mono-tabular text-[11px] text-[#59554E]">{livePolicyDsaResult.taylor.formula}</p>
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-lg border border-[#D6D1C7] bg-white/80 p-2.5">
                <div className="text-[10px] text-[#59554E]">Implied BI Rate</div>
                <div className="font-mono-tabular text-xl font-bold text-[#E3120B]">
                  {livePolicyDsaResult.taylor.impliedPolicyRate}%
                </div>
                <div className="font-mono-tabular text-[10px] text-[#59554E]">
                  Gap: {livePolicyDsaResult.taylor.policyGapBps > 0 ? "+" : ""}
                  {livePolicyDsaResult.taylor.policyGapBps} bps
                </div>
              </div>
              <div className="rounded-lg border border-[#D6D1C7] bg-white/80 p-2.5">
                <div className="text-[10px] text-[#59554E]">Actual BI Rate</div>
                <div className="font-mono-tabular text-xl font-bold text-[#121212]">
                  {livePolicyDsaResult.taylor.actualPolicyRate}%
                </div>
                <div
                  className={`font-mono-tabular text-[10px] font-bold ${
                    livePolicyDsaResult.taylor.stance === "Restrictive"
                      ? "text-[#B91C1C]"
                      : livePolicyDsaResult.taylor.stance === "Accommodative"
                      ? "text-[#006BA2]"
                      : "text-[#146C43]"
                  }`}
                >
                  {livePolicyDsaResult.taylor.stance}
                </div>
              </div>
            </div>

            <div className="space-y-2.5 text-xs">
              {[
                {
                  label: "r* Suku Bunga Riil Netral",
                  value: taylorParams.neutralRealRate,
                  min: 0.5,
                  max: 4.5,
                  step: 0.25,
                  unit: "%",
                  onChange: (v: number) => setTaylorParams((p) => ({ ...p, neutralRealRate: v })),
                },
                {
                  label: "Target Inflasi π*",
                  value: taylorParams.targetInflation,
                  min: 1.5,
                  max: 4.5,
                  step: 0.25,
                  unit: "%",
                  onChange: (v: number) => setTaylorParams((p) => ({ ...p, targetInflation: v })),
                },
                {
                  label: "Output Gap (y − y*)",
                  value: taylorParams.outputGapPct,
                  min: -3.0,
                  max: 3.0,
                  step: 0.1,
                  unit: "%",
                  onChange: (v: number) => setTaylorParams((p) => ({ ...p, outputGapPct: v })),
                },
                {
                  label: "Utang Pemerintah Awal",
                  value: dsaParams.initialDebtGdp,
                  min: 20,
                  max: 85,
                  step: 0.5,
                  unit: "% PDB",
                  onChange: (v: number) => setDsaParams((p) => ({ ...p, initialDebtGdp: v })),
                },
                {
                  label: "Bunga Efektif Utang (r)",
                  value: dsaParams.nominalInterestRatePct,
                  min: 3.0,
                  max: 11.0,
                  step: 0.1,
                  unit: "%",
                  onChange: (v: number) => setDsaParams((p) => ({ ...p, nominalInterestRatePct: v })),
                },
                {
                  label: "Pertumbuhan PDB Nominal (g)",
                  value: dsaParams.nominalGdpGrowthPct,
                  min: 2.0,
                  max: 12.0,
                  step: 0.1,
                  unit: "%",
                  onChange: (v: number) => setDsaParams((p) => ({ ...p, nominalGdpGrowthPct: v })),
                },
                {
                  label: "Saldo Primer (PB)",
                  value: dsaParams.primaryBalancePctGdp,
                  min: -3.0,
                  max: 2.0,
                  step: 0.1,
                  unit: "% PDB",
                  onChange: (v: number) => setDsaParams((p) => ({ ...p, primaryBalancePctGdp: v })),
                },
              ].map((s) => (
                <div key={s.label} className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-[#4A4640]">{s.label}</span>
                    <span className="font-mono-tabular font-bold text-[#121212]">
                      {s.value > 0 && s.min < 0 ? "+" : ""}
                      {s.value} {s.unit}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={s.min}
                    max={s.max}
                    step={s.step}
                    value={s.value}
                    onChange={(e) => s.onChange(Number(e.target.value))}
                    className="ei-slider w-full"
                    aria-label={s.label}
                  />
                </div>
              ))}
            </div>

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={runPolicyDsa}
                className="flex-1 rounded-md border border-[#D6D1C7] bg-white/85 py-1.5 text-[11px] font-semibold text-[#121212] hover:border-[#006BA2] hover:text-[#006BA2]"
              >
                Verifikasi Server
              </button>
              <button
                type="button"
                onClick={() => {
                  setTaylorParams({
                    neutralRealRate: 2.25,
                    targetInflation: 2.5,
                    outputGapPct: 0.1,
                    inflationWeight: 0.5,
                    outputWeight: 0.5,
                  });
                  if (labData?.baselineMacro) {
                    setDsaParams({
                      initialDebtGdp: Number(labData.baselineMacro.debtGdp.toFixed(1)),
                      nominalInterestRatePct: Number(labData.baselineMacro.sbn10y.toFixed(2)),
                      nominalGdpGrowthPct: Number((labData.baselineMacro.gdpYoy + labData.baselineMacro.cpiYoy).toFixed(2)),
                      primaryBalancePctGdp: -0.15,
                    });
                  }
                }}
                className="rounded-md border border-[#D6D1C7] bg-white/85 px-3 py-1.5 text-[11px] font-medium text-[#59554E] hover:border-[#E3120B] hover:text-[#E3120B]"
              >
                Reset
              </button>
            </div>
          </div>

          <div className="space-y-4 lg:col-span-7">
            <ChartContainer
              title={`Sovereign Debt Sustainability Analysis (Status: ${livePolicyDsaResult.dsa.riskRating})`}
              subtitle={`r − g = ${livePolicyDsaResult.dsa.rMinusG}% · Primary balance penstabil: ${livePolicyDsaResult.dsa.stabilizingPrimaryBalancePctGdp}% PDB`}
              option={dsaChartOption}
              height={240}
            />
            <div className="rounded-lg border border-[#D6D1C7] bg-white px-4 py-3 text-xs text-[#3F3D39]">
              <span className="font-semibold text-[#121212]">Dinamika Snowball Fiskal &amp; Moneter: </span>
              Dengan selisih bunga–pertumbuhan{" "}
              <strong className="font-mono-tabular text-[#E3120B]">
                r − g = {livePolicyDsaResult.dsa.rMinusG > 0 ? "+" : ""}
                {livePolicyDsaResult.dsa.rMinusG}%
              </strong>{" "}
              dan saldo primer {dsaParams.primaryBalancePctGdp}% PDB, posisi kebijakan moneter Taylor Rule saat ini bersifat{" "}
              <strong className="text-[#121212]">{livePolicyDsaResult.taylor.stance}</strong> (implied BI Rate{" "}
              <span className="font-mono-tabular font-semibold">{livePolicyDsaResult.taylor.impliedPolicyRate}%</span>).
            </div>
            <div className="glass-bento p-4">
              <h4 className="mb-2 text-xs font-bold text-[#121212]">
                Matriks Sensitivitas Utang Akhir Tahun ke-5 (% PDB): Saldo Primer vs (r − g)
              </h4>
              <div className="overflow-x-auto">
                <table className="w-full text-center text-[11px]">
                  <thead>
                    <tr className="border-b border-[#D6D1C7] text-[#59554E]">
                      <th className="py-1.5 pr-2 text-left">PB \ (r−g)</th>
                      {livePolicyDsaResult.dsa.sensitivityMatrix.rMinusGValues.map((rg: number) => (
                        <th key={rg} className="font-mono-tabular py-1.5 px-2">
                          {rg > 0 ? `+${rg}` : rg}%
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {livePolicyDsaResult.dsa.sensitivityMatrix.primaryBalances.map((pb: number, rIdx: number) => (
                      <tr key={pb} className="border-b border-[#EDE9E0]">
                        <td className="font-mono-tabular py-1.5 pr-2 text-left font-semibold text-[#121212]">
                          {pb > 0 ? `+${pb}` : pb}%
                        </td>
                        {livePolicyDsaResult.dsa.sensitivityMatrix.terminalDebtMatrix[rIdx].map((val: number, cIdx: number) => (
                          <td
                            key={cIdx}
                            className={`font-mono-tabular py-1.5 px-2 font-semibold transition-colors ${
                              val > 55
                                ? "bg-[#F3C2C0]/60 text-[#75050A]"
                                : val > 42
                                ? "bg-[#FEF3C7]/70 text-[#92400E]"
                                : "bg-[#B8D7E8]/45 text-[#0C4A6E]"
                            }`}
                          >
                            {val}%
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: MACRO SHOCK SIMULATOR */}
      {activeLabTab === "shock_sim" && liveSimResult && (
        <div key="lab-shock" className="anim-view-enter grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="glass-bento space-y-3.5 p-4 lg:col-span-5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="font-serif text-sm font-bold text-[#121212]">Macro Shock Simulator</h3>
                <p className="text-[10px] text-[#146C43] font-semibold">Live 0ms — grafik &amp; tabel berubah saat slider digeser</p>
              </div>
              <ProvenanceTag type="model_derived" />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(["baseline", "bull", "bear", "stagflation"] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => applyPreset(p)}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-semibold capitalize ${
                    shockInput.preset === p
                      ? "btn-red-gradient"
                      : "border border-[#D6D1C7] bg-white/80 text-[#3F3D39] hover:border-[#E3120B]"
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
            <div className="space-y-2.5 text-xs">
              {[
                {
                  label: "Shock PDB Riil",
                  value: shockInput.gdpShockPp,
                  min: -5,
                  max: 3,
                  step: 0.1,
                  unit: "pp",
                  onChange: (v: number) => setShockInput((p) => ({ ...p, preset: "custom", gdpShockPp: v })),
                },
                {
                  label: "Shock Inflasi IHK",
                  value: shockInput.inflationShockPp,
                  min: -2,
                  max: 6,
                  step: 0.1,
                  unit: "pp",
                  onChange: (v: number) => setShockInput((p) => ({ ...p, preset: "custom", inflationShockPp: v })),
                },
                {
                  label: "Shock Suku Bunga BI Rate",
                  value: shockInput.rateShockBps,
                  min: -200,
                  max: 400,
                  step: 25,
                  unit: "bps",
                  onChange: (v: number) => setShockInput((p) => ({ ...p, preset: "custom", rateShockBps: v })),
                },
                {
                  label: "Depresiasi Kurs USD/IDR",
                  value: shockInput.fxShockPct,
                  min: -15,
                  max: 35,
                  step: 0.5,
                  unit: "%",
                  onChange: (v: number) => setShockInput((p) => ({ ...p, preset: "custom", fxShockPct: v })),
                },
                {
                  label: "Shock Harga Komoditas",
                  value: shockInput.commodityShockPct,
                  min: -40,
                  max: 80,
                  step: 1,
                  unit: "%",
                  onChange: (v: number) => setShockInput((p) => ({ ...p, preset: "custom", commodityShockPct: v })),
                },
                {
                  label: "Shock Saldo Primer Fiskal",
                  value: shockInput.fiscalPrimaryShockPp,
                  min: -4,
                  max: 2,
                  step: 0.1,
                  unit: "pp",
                  onChange: (v: number) => setShockInput((p) => ({ ...p, preset: "custom", fiscalPrimaryShockPp: v })),
                },
                {
                  label: "Horizon Simulasi",
                  value: shockInput.horizonMonths,
                  min: 6,
                  max: 24,
                  step: 3,
                  unit: "bulan",
                  onChange: (v: number) => setShockInput((p) => ({ ...p, horizonMonths: v })),
                },
              ].map((s) => (
                <div key={s.label} className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-[#4A4640]">{s.label}</span>
                    <span
                      className={`font-mono-tabular font-bold ${
                        s.unit !== "bulan" && s.value > 0
                          ? "text-[#006BA2]"
                          : s.unit !== "bulan" && s.value < 0
                          ? "text-[#B91C1C]"
                          : "text-[#121212]"
                      }`}
                    >
                      {s.unit !== "bulan" && s.value > 0 ? "+" : ""}
                      {s.value} {s.unit}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={s.min}
                    max={s.max}
                    step={s.step}
                    value={s.value}
                    onChange={(e) => s.onChange(Number(e.target.value))}
                    className="ei-slider w-full"
                    aria-label={s.label}
                  />
                </div>
              ))}
            </div>
            <button
              type="button"
              disabled={simBusy}
              onClick={() => runSimulation()}
              className="w-full rounded-md border border-[#D6D1C7] bg-white/85 py-1.5 text-[11px] font-semibold text-[#121212] hover:border-[#006BA2] hover:text-[#006BA2] disabled:opacity-50"
            >
              {simBusy ? "Menyinkronkan server..." : "Simpan / Verifikasi Skenario di Server"}
            </button>
          </div>

          <div className="glass-bento space-y-3 p-4 lg:col-span-7">
            <h3 className="font-serif text-sm font-bold text-[#121212]">
              Dampak Simulasi ({liveSimResult.preset.toUpperCase()} · {liveSimResult.horizonMonths} Bulan)
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#D6D1C7] text-[#59554E]">
                  <tr>
                    <th className="py-2 pr-3">Variabel Makro</th>
                    <th className="py-2 pr-3 text-right">Baseline</th>
                    <th className="py-2 pr-3 text-right">Proyeksi Shock</th>
                    <th className="py-2 pr-3 text-right">Delta</th>
                    <th className="py-2 text-right">Interval 80%</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDE9E0]">
                  {liveSimResult.deltas.map((d: any) => (
                    <tr key={d.indicator}>
                      <td className="py-2 pr-3 font-medium text-[#121212]">{d.indicator}</td>
                      <td className="font-mono-tabular py-2 pr-3 text-right text-[#59554E]">
                        {formatNumber(d.baseline)} {d.unit}
                      </td>
                      <td className="font-mono-tabular py-2 pr-3 text-right font-bold text-[#121212]">
                        {formatNumber(d.shocked)} {d.unit}
                      </td>
                      <td
                        className={`font-mono-tabular py-2 pr-3 text-right font-semibold ${
                          d.delta >= 0 ? "text-[#006BA2]" : "text-[#B91C1C]"
                        }`}
                      >
                        {d.delta >= 0 ? "+" : ""}
                        {formatNumber(d.delta)}
                      </td>
                      <td className="font-mono-tabular py-2 text-right text-[#59554E]">
                        [{formatNumber(d.confidence80[0])} — {formatNumber(d.confidence80[1])}]
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ul className="space-y-1 border-t border-[#EDE9E0] pt-2 text-[11px] text-[#59554E]">
              {liveSimResult.assumptions.map((a: string, i: number) => (
                <li key={i}>• {a}</li>
              ))}
            </ul>
            <ChartContainer
              title="Visualisasi Pergeseran Shock Relatif vs Baseline (%)"
              subtitle="Perbandingan magnitudo respons lintas variabel makroekonomi"
              option={shockDeltaOption}
              height={230}
            />
          </div>
        </div>
      )}

      {/* TAB 5: CROSS-ASSET SENSITIVITY */}
      {activeLabTab === "cross_asset" && labData && (
        <div key="lab-cross-asset" className="anim-view-enter space-y-4">
          <ChartContainer
            title="Heatmap Sensitivitas Cross-Asset terhadap Faktor Makro"
            subtitle="Merah = korelasi negatif kuat · Biru = korelasi positif kuat · Arahkan kursor untuk nilai presisi"
            option={crossAssetHeatmapOption}
            height={260}
            enableZoom={false}
          />
          <div className="glass-bento p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-serif text-sm font-bold text-[#121212]">Cross-Asset Macro Sensitivity Matrix</h3>
              <p className="text-xs text-[#59554E]">
                Korelasi Pearson historis lintas ekuitas, obligasi, kurs valas, dan komoditas terhadap faktor makro
              </p>
            </div>
            <ProvenanceTag type="model_derived" />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#D6D1C7] text-[#59554E]">
                <tr>
                  <th className="py-2 pr-3">Aset</th>
                  <th className="py-2 pr-3 text-right">Terbaru</th>
                  <th className="py-2 pr-3 text-center">vs USD/IDR</th>
                  <th className="py-2 pr-3 text-center">vs BI Rate</th>
                  <th className="py-2 pr-3 text-center">vs CPI IDN</th>
                  <th className="py-2 pr-3 text-center">vs Brent</th>
                  <th className="py-2 pr-3 text-center">vs UST 10Y</th>
                  <th className="py-2 text-right">n</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDE9E0]">
                {labData.crossAsset.map((r: any) => {
                  const cell = (v: number | null) => {
                    if (v === null) return <span className="text-[#59554E]">—</span>;
                    const bg =
                      v >= 0.45
                        ? "bg-[#B8D7E8]/60 text-[#0C4A6E]"
                        : v <= -0.45
                        ? "bg-[#F3C2C0]/60 text-[#75050A]"
                        : "text-[#3F3D39]";
                    return <span className={`font-mono-tabular inline-block min-w-[52px] rounded px-1.5 py-0.5 font-semibold ${bg}`}>{v.toFixed(2)}</span>;
                  };
                  return (
                    <tr key={r.assetCode}>
                      <td className="py-2 pr-3">
                        <div className="font-mono-tabular font-semibold text-[#E3120B]">{r.assetCode}</div>
                        <div className="text-[11px] text-[#59554E]">{r.assetName}</div>
                      </td>
                      <td className="font-mono-tabular py-2 pr-3 text-right font-semibold text-[#121212]">
                        {r.latestValue !== null ? formatNumber(r.latestValue) : "—"}
                      </td>
                      <td className="py-2 pr-3 text-center">{cell(r.corrToFx)}</td>
                      <td className="py-2 pr-3 text-center">{cell(r.corrToBiRate)}</td>
                      <td className="py-2 pr-3 text-center">{cell(r.corrToCpi)}</td>
                      <td className="py-2 pr-3 text-center">{cell(r.corrToBrent)}</td>
                      <td className="py-2 pr-3 text-center">{cell(r.corrToUst10y)}</td>
                      <td className="font-mono-tabular py-2 text-right text-[#59554E]">{r.sampleSize}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          </div>
        </div>
      )}

      {/* TAB 6: VERIFIED DATA SOURCE REGISTRY */}
      {activeLabTab === "sources" && labData && (
        <div key="lab-sources" className="anim-view-enter space-y-4">
          <ChartContainer
            title="Distribusi Status Konektivitas Provider Resmi"
            subtitle="Proporsi sumber Live Verified, Auth/API Key, WAF 403, dan Referensi Manual/CSV"
            option={sourceStatusOption}
            height={230}
            enableZoom={false}
          />
          <div className="glass-bento p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="flex items-center gap-1.5 font-serif text-sm font-bold text-[#121212]">
                <Database className="h-4 w-4 text-[#E3120B]" />
                Registry Sumber Data Resmi Terverifikasi
              </h3>
              <p className="text-xs text-[#59554E]">
                Audit jujur status konektivitas aktual runtime: HTTP 200 live vs membutuhkan API key vs WAF blocked 403 vs CSV/referensi
              </p>
            </div>
            <div className="flex items-center gap-2 text-[11px]">
              <span className="inline-flex items-center gap-1 text-[#146C43] font-semibold">
                <TrendingUp className="h-3 w-3" /> Live Verified
              </span>
              <span className="inline-flex items-center gap-1 text-[#B91C1C] font-semibold">
                <ShieldAlert className="h-3 w-3" /> WAF 403
              </span>
              <span className="inline-flex items-center gap-1 text-[#59554E]">
                <Activity className="h-3 w-3" /> Auth/CSV
              </span>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#D6D1C7] text-[#59554E]">
                <tr>
                  <th className="py-2 pr-3">Provider</th>
                  <th className="py-2 pr-3">Status Runtime</th>
                  <th className="py-2 pr-3">Auth</th>
                  <th className="py-2 pr-3">Frekuensi</th>
                  <th className="py-2 pr-3">Cakupan</th>
                  <th className="py-2 pr-3">Kebijakan Revisi</th>
                  <th className="py-2">Catatan Verifikasi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDE9E0]">
                {labData.dataSources.map((src: any) => (
                  <tr key={src.code} className="hover:bg-white/60">
                    <td className="py-2 pr-3">
                      <div className="font-semibold text-[#121212]">{src.name}</div>
                      <div className="font-mono-tabular text-[10px] text-[#59554E]">{src.code} · {src.jurisdiction}</div>
                    </td>
                    <td className="py-2 pr-3">
                      <span
                        className={`font-mono-tabular inline-flex rounded border px-1.5 py-0.5 text-[10px] font-bold ${
                          src.runtimeStatus === "live_verified"
                            ? "border-[#146C43]/35 bg-[#ECFDF5] text-[#146C43]"
                            : src.runtimeStatus === "waf_blocked_403"
                            ? "border-[#B91C1C]/35 bg-[#FEF2F2] text-[#B91C1C]"
                            : src.runtimeStatus === "auth_required"
                            ? "border-[#B45309]/35 bg-[#FFFBEB] text-[#B45309]"
                            : "border-[#D6D1C7] bg-[#F4F1EA] text-[#59554E]"
                        }`}
                      >
                        {src.runtimeStatus.toUpperCase()}
                      </span>
                    </td>
                    <td className="py-2 pr-3 text-[#59554E]">{src.authRequired ? "Key Required" : "Public"}</td>
                    <td className="py-2 pr-3 text-[#59554E]">{src.frequency}</td>
                    <td className="py-2 pr-3 text-[#59554E]">{src.historicalCoverage}</td>
                    <td className="py-2 pr-3 text-[#59554E]">{src.revisionPolicy}</td>
                    <td className="py-2 text-[11px] text-[#59554E]">{src.notes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </div>
        </div>
      )}

      {/* NEW LAB TABS */}
      {activeLabTab === "scenario_compare" && labData?.baselineMacro && (
        <div key="lab-scenario-compare" className="anim-view-enter">
          <ScenarioComparatorPanel baselineMacro={labData.baselineMacro} />
        </div>
      )}

      {activeLabTab === "rolling_corr" && labData?.seriesByCode && (
        <div key="lab-rolling-corr" className="anim-view-enter">
          <RollingCorrelationPanel
            seriesByCode={labData.seriesByCode}
            indicatorOptions={labData.indicatorOptions ?? []}
          />
        </div>
      )}

      {activeLabTab === "real_rate_carry" && labData?.baselineMacro && (
        <div key="lab-real-rate" className="anim-view-enter">
          <RealRateCarrySimulator baselineMacro={labData.baselineMacro} />
        </div>
      )}

      {activeLabTab === "imf_oecd" && (
        <div key="lab-imf-oecd" className="anim-view-enter">
          <ImfOecdOutlookPanel />
        </div>
      )}
    </div>
  );
}
