import { useEffect, useMemo, useState } from "react";
import * as echarts from "echarts";
import {
  ArrowRight,
  GitBranch,
  Network,
  Pause,
  Play,
  RotateCcw,
  Route,
  Sparkles,
} from "lucide-react";
import { ChartContainer, TERMINAL_CHART_BASE } from "./ChartContainer";
import { KpiCard } from "./UiPrimitives";
import {
  buildSchoolFlowLinks,
  CITATION_EDGES,
  CITATION_NODES,
  CITATION_RELATION_META,
  CitationNode,
  CitationRelationType,
  computeGraphMetrics,
  ECONOMIC_SCHOOLS,
  EconomicSchoolId,
  filterCitationGraph,
  findGenealogyPath,
  getNodeNeighborhood,
  HISTORICAL_ERAS,
} from "../engines/citationKnowledgeGraphEngine";

interface CitationKnowledgeGraphPanelProps {
  onJumpToCatalogTheory?: (keyword: string) => void;
}

type GraphTab = "timeline" | "force" | "flows";
type SizingMode = "pagerank" | "inDegree" | "uniform";

const ALL_SCHOOL_IDS = ECONOMIC_SCHOOLS.map((s) => s.id);
const ALL_RELATION_IDS: CitationRelationType[] = [
  "extends",
  "critiques",
  "synthesizes",
  "empirical",
];

// Spread historical years evenly by visual epoch so 1936-2018 does not bunch tightly
function yearToTimelineX(year: number): number {
  if (year <= 1890) {
    // 1776..1890 -> 4..26
    return 4 + ((year - 1776) / (1890 - 1776)) * 22;
  }
  if (year <= 1937) {
    // 1890..1937 -> 26..40
    return 26 + ((year - 1890) / (1937 - 1890)) * 14;
  }
  if (year <= 1968) {
    // 1937..1968 -> 40..60
    return 40 + ((year - 1937) / (1968 - 1937)) * 20;
  }
  if (year <= 1993) {
    // 1968..1993 -> 60..80
    return 60 + ((year - 1968) / (1993 - 1968)) * 20;
  }
  // 1993..2018 -> 80..96
  return 80 + ((year - 1993) / (2018 - 1993)) * 16;
}

// Compute gentle vertical jitter within each school lane to eliminate label overlap
function buildNodePositionMap(nodes: CitationNode[]): Map<string, [number, number]> {
  const schoolMeta = new Map(ECONOMIC_SCHOOLS.map((s) => [s.id, s]));
  const map = new Map<string, [number, number]>();
  const bySchool = new Map<EconomicSchoolId, CitationNode[]>();

  for (const node of nodes) {
    if (!bySchool.has(node.school)) bySchool.set(node.school, []);
    bySchool.get(node.school)!.push(node);
  }

  for (const [schoolId, list] of bySchool.entries()) {
    const baseLane = schoolMeta.get(schoolId)?.laneIndex ?? 0;
    const sorted = [...list].sort((a, b) => a.year - b.year);
    sorted.forEach((node, idx) => {
      const x = yearToTimelineX(node.year);
      let yOffset = 0;
      if (sorted.length > 1) {
        const prev = idx > 0 ? yearToTimelineX(sorted[idx - 1].year) : -999;
        if (x - prev < 9) {
          yOffset = idx % 2 === 0 ? 0.28 : -0.28;
        } else {
          yOffset = (idx % 2 === 0 ? 1 : -1) * 0.1;
        }
      }
      map.set(node.id, [Number(x.toFixed(2)), Number((baseLane + yOffset).toFixed(2))]);
    });
  }
  return map;
}

export function CitationKnowledgeGraphPanel({
  onJumpToCatalogTheory,
}: CitationKnowledgeGraphPanelProps) {
  const [activeTab, setActiveTab] = useState<GraphTab>("timeline");
  const [maxYear, setMaxYear] = useState<number>(2018);
  const [isPlayingTimeline, setIsPlayingTimeline] = useState<boolean>(false);
  const [pulseEnabled, setPulseEnabled] = useState<boolean>(true);
  const [sizingMode, setSizingMode] = useState<SizingMode>("pagerank");
  const [activeSchools, setActiveSchools] = useState<EconomicSchoolId[]>(ALL_SCHOOL_IDS);
  const [activeRelations, setActiveRelations] =
    useState<CitationRelationType[]>(ALL_RELATION_IDS);

  const [selectedNodeId, setSelectedNodeId] = useState<string>("cgw_1999");
  const [pathStartId, setPathStartId] = useState<string>("smith_1776");
  const [pathEndId, setPathEndId] = useState<string>("hank_2018");
  const [highlightPath, setHighlightPath] = useState<boolean>(false);

  const schoolMap = useMemo(
    () => new Map(ECONOMIC_SCHOOLS.map((s) => [s.id, s])),
    []
  );
  const nodeMap = useMemo(
    () => new Map(CITATION_NODES.map((n) => [n.id, n])),
    []
  );

  // Respect prefers-reduced-motion for particle pulses
  const reducedMotion = useMemo(() => {
    if (typeof window === "undefined" || !window.matchMedia) return false;
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }, []);

  const filtered = useMemo(
    () => filterCitationGraph(maxYear, activeSchools, activeRelations),
    [maxYear, activeSchools, activeRelations]
  );

  const metrics = useMemo(
    () => computeGraphMetrics(filtered.nodes, filtered.edges),
    [filtered.nodes, filtered.edges]
  );

  const fullMetrics = useMemo(
    () => computeGraphMetrics(CITATION_NODES, CITATION_EDGES),
    []
  );

  const positionMap = useMemo(
    () => buildNodePositionMap(CITATION_NODES),
    []
  );

  const selectedNode =
    nodeMap.get(selectedNodeId) ?? CITATION_NODES[CITATION_NODES.length - 3];

  const neighborhood = useMemo(
    () => getNodeNeighborhood(selectedNode.id, CITATION_EDGES),
    [selectedNode.id]
  );

  const genealogyPath = useMemo(
    () => findGenealogyPath(pathStartId, pathEndId, CITATION_EDGES),
    [pathStartId, pathEndId]
  );

  const pathNodeSet = useMemo(
    () => new Set(highlightPath && genealogyPath ? genealogyPath.nodeIds : []),
    [highlightPath, genealogyPath]
  );
  const pathEdgeKeySet = useMemo(() => {
    const s = new Set<string>();
    if (highlightPath && genealogyPath) {
      for (const e of genealogyPath.edges) s.add(`${e.source}->${e.target}`);
    }
    return s;
  }, [highlightPath, genealogyPath]);

  // Historical Timeline Autoplay (1776 -> 2018)
  useEffect(() => {
    if (!isPlayingTimeline) return;
    if (reducedMotion) {
      setMaxYear(2018);
      setIsPlayingTimeline(false);
      return;
    }
    const timer = window.setInterval(() => {
      setMaxYear((prev) => {
        if (prev >= 2018) {
          setIsPlayingTimeline(false);
          return 2018;
        }
        if (prev < 1890) return Math.min(1890, prev + 19);
        if (prev < 1937) return Math.min(1937, prev + 12);
        return Math.min(2018, prev + 6);
      });
    }, 360);
    return () => window.clearInterval(timer);
  }, [isPlayingTimeline, reducedMotion]);

  const activeEra = useMemo(() => {
    let chosen = HISTORICAL_ERAS[0];
    for (const era of HISTORICAL_ERAS) {
      if (maxYear >= era.year) chosen = era;
    }
    return chosen;
  }, [maxYear]);

  const toggleSchool = (id: EconomicSchoolId) => {
    setActiveSchools((prev) => {
      if (prev.includes(id)) {
        return prev.length === 1 ? prev : prev.filter((s) => s !== id);
      }
      return [...prev, id];
    });
  };

  const toggleRelation = (rel: CitationRelationType) => {
    setActiveRelations((prev) => {
      if (prev.includes(rel)) {
        return prev.length === 1 ? prev : prev.filter((r) => r !== rel);
      }
      return [...prev, rel];
    });
  };

  const getNodeSize = (id: string) => {
    const m = metrics[id];
    if (sizingMode === "uniform") return 20;
    if (sizingMode === "inDegree") return 14 + (m?.inDegree ?? 0) * 4.5;
    return 14 + ((m?.pageRank ?? 20) / 100) * 20;
  };

  // Timeline Chronological Graph (ECharts lines + animated particle pulses + scatter)
  const timelineOption = useMemo<echarts.EChartsCoreOption>(() => {
    const focusNeighbors = new Set<string>([selectedNode.id]);
    for (const e of filtered.edges) {
      if (e.source === selectedNode.id) focusNeighbors.add(e.target);
      if (e.target === selectedNode.id) focusNeighbors.add(e.source);
    }

    const lineData = filtered.edges.map((e) => {
      const p1 = positionMap.get(e.source) ?? [0, 0];
      const p2 = positionMap.get(e.target) ?? [0, 0];
      const rel = CITATION_RELATION_META[e.relation];
      const key = `${e.source}->${e.target}`;
      const isOnPath = pathEdgeKeySet.has(key);
      const isConnected = e.source === selectedNode.id || e.target === selectedNode.id;

      let opacity = 0.28;
      let width = 1 + e.weight * 0.4;
      let color = rel.color;

      if (highlightPath && genealogyPath) {
        opacity = isOnPath ? 0.98 : 0.08;
        width = isOnPath ? 3.2 : 1;
        color = isOnPath ? "#E3120B" : "#C4BEB2";
      } else if (isConnected) {
        opacity = 0.92;
        width = 1.6 + e.weight * 0.55;
      }

      return {
        coords: [p1, p2],
        name: `${nodeMap.get(e.source)?.shortLabel ?? e.source} → ${nodeMap.get(e.target)?.shortLabel ?? e.target}`,
        relationLabel: rel.label,
        note: e.note,
        year: e.year,
        lineStyle: {
          color,
          width,
          opacity,
          type: rel.lineType,
          curveness: e.source < e.target ? 0.14 : -0.14,
        },
      };
    });

    const pulseEdges =
      pulseEnabled && !reducedMotion
        ? lineData.filter((l) => {
            if (highlightPath && genealogyPath) return l.lineStyle.opacity > 0.5;
            return l.lineStyle.opacity >= 0.85;
          })
        : [];

    const scatterData = filtered.nodes.map((node) => {
      const [x, y] = positionMap.get(node.id) ?? [0, 0];
      const school = schoolMap.get(node.school);
      const isSelected = node.id === selectedNode.id;
      const isOnPath = pathNodeSet.has(node.id);
      const isNeighbor = focusNeighbors.has(node.id);

      let opacity = 0.95;
      if (highlightPath && genealogyPath) {
        opacity = isOnPath ? 1 : 0.22;
      } else if (!isNeighbor && filtered.nodes.length > 8) {
        opacity = 0.45;
      }

      return {
        name: node.shortLabel,
        nodeId: node.id,
        titleId: node.titleId,
        economist: node.economist,
        year: node.year,
        schoolLabel: school?.label ?? node.school,
        jelCode: node.jelCode,
        pageRank: metrics[node.id]?.pageRank ?? 0,
        inDegree: metrics[node.id]?.inDegree ?? 0,
        value: [x, y],
        symbolSize: isSelected || isOnPath ? getNodeSize(node.id) + 6 : getNodeSize(node.id),
        itemStyle: {
          color: school?.color ?? "#59554E",
          opacity,
          borderColor: isSelected ? "#121212" : isOnPath ? "#E3120B" : "#FFFFFF",
          borderWidth: isSelected ? 3 : isOnPath ? 2.8 : 1.8,
          shadowBlur: isSelected || isOnPath ? 10 : 0,
          shadowColor: isOnPath ? "rgba(227,18,11,0.35)" : "rgba(18,18,18,0.22)",
        },
        label: {
          show: true,
          position: "top",
          distance: 5,
          formatter: node.shortLabel,
          fontSize: isSelected || isOnPath ? 10.5 : 9.5,
          fontWeight: isSelected || isOnPath ? 700 : 500,
          color: isSelected || isOnPath ? "#121212" : "#3F3D39",
          opacity: highlightPath && genealogyPath && !isOnPath ? 0.35 : 1,
        },
      };
    });

    return {
      ...TERMINAL_CHART_BASE,
      tooltip: {
        ...TERMINAL_CHART_BASE.tooltip,
        trigger: "item",
        formatter: (p: any) => {
          if (p.seriesType === "scatter") {
            const d = p.data;
            return `<div style="max-width:250px;white-space:normal">
              <strong>${d.titleId}</strong><br/>
              <span style="color:#59554E">${d.economist} (${d.year}) · JEL ${d.jelCode}</span><br/>
              <span>Mazhab: <b>${d.schoolLabel}</b></span><br/>
              <span>PageRank: <b>${d.pageRank}/100</b> · Sitasi masuk: <b>${d.inDegree}</b></span><br/>
              <em style="color:#006BA2;font-size:10px">Klik simpul untuk inspeksi silsilah</em>
            </div>`;
          }
          if (p.seriesType === "lines") {
            const d = p.data;
            return `<div style="max-width:240px;white-space:normal">
              <strong>${d.name}</strong><br/>
              <span style="color:#E3120B;font-weight:600">${d.relationLabel} (${d.year})</span><br/>
              <span style="font-size:11px">${d.note}</span>
            </div>`;
          }
          return p.name;
        },
      },
      grid: { top: 28, left: 132, right: 34, bottom: 42 },
      xAxis: {
        type: "value",
        min: 0,
        max: 100,
        splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
        axisLine: { lineStyle: { color: "#C9C3B8" } },
        axisTick: { show: false },
        axisLabel: {
          fontSize: 10,
          fontWeight: 600,
          color: "#59554E",
          formatter: (val: number) => {
            if (Math.abs(val - 4) < 3) return "1776";
            if (Math.abs(val - 26) < 3) return "1890";
            if (Math.abs(val - 40) < 3) return "1937";
            if (Math.abs(val - 60) < 3) return "1968";
            if (Math.abs(val - 80) < 3) return "1993";
            if (Math.abs(val - 96) < 3) return "2018";
            return "";
          },
        },
        name: "Kronologi Evolusi Pemikiran Ekonomi (Skala Epok)",
        nameLocation: "middle",
        nameGap: 24,
      },
      yAxis: {
        type: "value",
        min: -0.7,
        max: 6.7,
        interval: 1,
        axisLine: { show: false },
        axisTick: { show: false },
        splitLine: { lineStyle: { color: "#E6E2DA", type: "solid" } },
        axisLabel: {
          fontSize: 10.5,
          fontWeight: 600,
          color: "#3F3D39",
          formatter: (v: number) => {
            const sc = ECONOMIC_SCHOOLS.find((s) => s.laneIndex === v);
            return sc ? sc.label : "";
          },
        },
      },
      series: [
        {
          name: "Sitasi Historis",
          type: "lines",
          coordinateSystem: "cartesian2d",
          polyline: false,
          zlevel: 1,
          data: lineData,
          silent: false,
        },
        ...(pulseEdges.length > 0
          ? [
              {
                name: "Aliran Pengaruh",
                type: "lines",
                coordinateSystem: "cartesian2d",
                zlevel: 2,
                silent: true,
                effect: {
                  show: true,
                  period: 3.4,
                  trailLength: 0.25,
                  symbol: "arrow",
                  symbolSize: 6,
                  color: highlightPath ? "#E3120B" : "#121212",
                },
                lineStyle: { opacity: 0, width: 0 },
                data: pulseEdges,
              },
            ]
          : []),
        {
          name: "Teori Ekonomi",
          type: "scatter",
          coordinateSystem: "cartesian2d",
          zlevel: 3,
          data: scatterData,
          emphasis: {
            scale: 1.18,
          },
        },
      ],
    };
  }, [
    filtered,
    metrics,
    positionMap,
    selectedNode.id,
    schoolMap,
    nodeMap,
    pulseEnabled,
    reducedMotion,
    highlightPath,
    genealogyPath,
    pathEdgeKeySet,
    pathNodeSet,
    sizingMode,
  ]);

  // Force-Directed Interactive Graph Option (Tab 2)
  const forceOption = useMemo<echarts.EChartsCoreOption>(() => {
    const categories = ECONOMIC_SCHOOLS.map((s) => ({
      name: s.label,
      itemStyle: { color: s.color },
    }));

    const nodes = filtered.nodes.map((n) => {
      const scIdx = ECONOMIC_SCHOOLS.findIndex((s) => s.id === n.school);
      const isSelected = n.id === selectedNode.id;
      const isOnPath = pathNodeSet.has(n.id);
      return {
        id: n.id,
        name: n.shortLabel,
        nodeId: n.id,
        titleId: n.titleId,
        economist: n.economist,
        year: n.year,
        category: scIdx >= 0 ? scIdx : 0,
        symbolSize: isSelected || isOnPath ? getNodeSize(n.id) + 8 : getNodeSize(n.id),
        value: metrics[n.id]?.pageRank ?? 0,
        itemStyle: {
          borderColor: isSelected ? "#121212" : isOnPath ? "#E3120B" : "#FFFFFF",
          borderWidth: isSelected ? 3 : isOnPath ? 2.5 : 1.5,
        },
      };
    });

    const links = filtered.edges.map((e) => {
      const rel = CITATION_RELATION_META[e.relation];
      const isOnPath = pathEdgeKeySet.has(`${e.source}->${e.target}`);
      return {
        source: e.source,
        target: e.target,
        relationLabel: rel.label,
        note: e.note,
        lineStyle: {
          color: highlightPath && genealogyPath ? (isOnPath ? "#E3120B" : "#D6D1C7") : rel.color,
          width: isOnPath ? 3.2 : 1 + e.weight * 0.45,
          opacity: highlightPath && genealogyPath ? (isOnPath ? 0.95 : 0.12) : 0.58,
          type: rel.lineType,
          curveness: 0.16,
        },
      };
    });

    return {
      ...TERMINAL_CHART_BASE,
      legend: {
        top: 0,
        textStyle: { fontSize: 10, color: "#4A4640" },
      },
      tooltip: {
        ...TERMINAL_CHART_BASE.tooltip,
        trigger: "item",
        formatter: (p: any) => {
          if (p.dataType === "node") {
            return `<strong>${p.data.titleId}</strong><br/>${p.data.economist} (${p.data.year})<br/>PageRank: <b>${p.data.value}/100</b>`;
          }
          if (p.dataType === "edge") {
            return `<strong>${p.data.relationLabel}</strong><br/><span style="font-size:11px">${p.data.note}</span>`;
          }
          return p.name;
        },
      },
      series: [
        {
          name: "Jaringan Sitasi",
          type: "graph",
          layout: "force",
          roam: true,
          draggable: true,
          top: 38,
          edgeSymbol: ["none", "arrow"],
          edgeSymbolSize: [0, 7],
          data: nodes,
          links,
          categories,
          label: {
            show: true,
            position: "right",
            fontSize: 9.5,
            color: "#121212",
          },
          emphasis: {
            focus: "adjacency",
            lineStyle: { width: 3.5, opacity: 1 },
          },
          force: {
            repulsion: 260,
            edgeLength: [60, 145],
            gravity: 0.08,
          },
        },
      ],
    };
  }, [filtered, metrics, selectedNode.id, pathNodeSet, pathEdgeKeySet, highlightPath, genealogyPath, sizingMode]);

  // Inter-School Sankey Flow Diagram (Tab 3)
  const sankeyLinks = useMemo(
    () => buildSchoolFlowLinks(CITATION_NODES, CITATION_EDGES),
    []
  );

  const sankeyOption = useMemo<echarts.EChartsCoreOption>(() => {
    const usedLabels = new Set<string>();
    for (const l of sankeyLinks) {
      usedLabels.add(l.source);
      usedLabels.add(l.target);
    }
    const sankeyNodes = ECONOMIC_SCHOOLS.filter((s) => usedLabels.has(s.label)).map(
      (s) => ({
        name: s.label,
        itemStyle: { color: s.color },
      })
    );

    return {
      ...TERMINAL_CHART_BASE,
      tooltip: {
        ...TERMINAL_CHART_BASE.tooltip,
        trigger: "item",
        triggerOn: "mousemove",
      },
      series: [
        {
          type: "sankey",
          left: 16,
          right: 150,
          top: 16,
          bottom: 16,
          nodeWidth: 16,
          nodeGap: 14,
          emphasis: { focus: "adjacency" },
          data: sankeyNodes,
          links: sankeyLinks,
          lineStyle: {
            color: "source",
            curveness: 0.5,
            opacity: 0.35,
          },
          label: {
            color: "#121212",
            fontSize: 11,
            fontWeight: 600,
          },
        },
      ],
    };
  }, [sankeyLinks]);

  const rankedTheories = useMemo(
    () =>
      [...CITATION_NODES]
        .map((n) => ({ node: n, m: fullMetrics[n.id] }))
        .sort((a, b) => (b.m?.pageRank ?? 0) - (a.m?.pageRank ?? 0))
        .slice(0, 12),
    [fullMetrics]
  );

  const handleChartClick = (params: any) => {
    const nodeId = params?.data?.nodeId;
    if (nodeId && nodeMap.has(nodeId)) {
      setSelectedNodeId(nodeId);
    }
  };

  const crossSchoolRatio = useMemo(() => {
    if (filtered.edges.length === 0) return 0;
    const cross = filtered.edges.filter(
      (e) => nodeMap.get(e.source)?.school !== nodeMap.get(e.target)?.school
    ).length;
    return Math.round((cross / filtered.edges.length) * 100);
  }, [filtered.edges, nodeMap]);

  const mostCentralVisible = useMemo(() => {
    let best = filtered.nodes[0];
    let bestScore = -1;
    for (const n of filtered.nodes) {
      const sc = metrics[n.id]?.pageRank ?? 0;
      if (sc > bestScore) {
        bestScore = sc;
        best = n;
      }
    }
    return best;
  }, [filtered.nodes, metrics]);

  return (
    <section
      className="glass-bento p-5 space-y-5"
      aria-label="Grafik Pengetahuan Jaringan Sitasi Antar-Teori Ekonomi"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E6E2DA] pb-4">
        <div className="max-w-3xl">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium text-[#59554E]">
            <span>Sejarah &amp; Evolusi Pemikiran Ekonomi</span>
            <span aria-hidden="true">·</span>
            <span>JEL B10–B59 / E10</span>
            <span aria-hidden="true">·</span>
            <span>1776–2018</span>
          </div>
          <h3 className="mt-1 font-serif text-xl font-bold leading-snug text-[#121212]">
            Grafik Pengetahuan Jaringan Sitasi Antar-Teori Ekonomi
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-[#59554E]">
            Peta interaktif evolusi gagasan ekonomi dari mazhab Klasik (Smith, Ricardo, Walras), Revolusi Keynesian &amp; IS–LM, Monetarisme &amp; Kritik Lucas, hingga DSGE Bayesian modern dan model agen heterogen (HANK).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              if (isPlayingTimeline) {
                setIsPlayingTimeline(false);
              } else {
                if (maxYear >= 2018) setMaxYear(1776);
                setIsPlayingTimeline(true);
              }
            }}
            className="btn-red-gradient inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0"
          >
            {isPlayingTimeline ? (
              <>
                <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                Jeda Evolusi
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                Putar Evolusi 1776→2018
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              setIsPlayingTimeline(false);
              setMaxYear(2018);
              setActiveSchools(ALL_SCHOOL_IDS);
              setActiveRelations(ALL_RELATION_IDS);
              setHighlightPath(false);
            }}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#D6D1C7] bg-white px-3 py-1.5 text-xs font-semibold text-[#121212] hover:border-[#E3120B] hover:text-[#E3120B] whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          title="Teori & Sitasi Aktif"
          value={`${filtered.nodes.length} teori`}
          deltaText={`${filtered.edges.length} tautan`}
          deltaTone="neutral"
          meta={[`Batas tahun ${maxYear}`]}
        />
        <KpiCard
          title="Sentralitas Tertinggi (PageRank)"
          value={mostCentralVisible?.shortLabel ?? "—"}
          deltaText={mostCentralVisible ? `Skor ${metrics[mostCentralVisible.id]?.pageRank ?? 0}` : undefined}
          deltaTone="positive"
          meta={[mostCentralVisible ? schoolMap.get(mostCentralVisible.school)?.label ?? "" : ""]}
        />
        <KpiCard
          title="Sintesis Lintas-Mazhab"
          value={`${crossSchoolRatio}%`}
          deltaText="Cross-school"
          deltaTone={crossSchoolRatio >= 40 ? "positive" : "neutral"}
          meta={["Proporsi sitasi lintas aliran"]}
        />
        <KpiCard
          title="Epok Aktif"
          value={activeEra.label}
          deltaTone="neutral"
          meta={[activeEra.note.slice(0, 52) + (activeEra.note.length > 52 ? "…" : "")]}
        />
      </div>

      {/* Interactive Timeline Scrubber */}
      <div className="flex flex-wrap items-center gap-4 rounded-lg border border-[#D6D1C7] bg-[#FAF8F4] px-4 py-3">
        <div className="min-w-[200px] flex-1 space-y-1">
          <div className="flex items-center justify-between text-xs">
            <label htmlFor="citation-year-slider" className="font-semibold text-[#121212]">
              Linimasa Kemunculan Teori
            </label>
            <span className="font-mono-tabular font-bold text-[#E3120B]">
              1776 – {maxYear}
            </span>
          </div>
          <input
            id="citation-year-slider"
            type="range"
            min={1776}
            max={2018}
            step={1}
            value={maxYear}
            onChange={(e) => {
              setIsPlayingTimeline(false);
              setMaxYear(Number(e.target.value));
            }}
            className="w-full accent-[#E3120B]"
          />
          <div className="flex flex-wrap gap-1.5 pt-0.5">
            {HISTORICAL_ERAS.map((era) => (
              <button
                key={era.year}
                type="button"
                onClick={() => {
                  setIsPlayingTimeline(false);
                  setMaxYear(era.year);
                }}
                className={`font-mono-tabular rounded px-1.5 py-0.5 text-[10px] font-semibold transition-colors whitespace-nowrap ${
                  maxYear === era.year
                    ? "bg-[#121212] text-white"
                    : "text-[#59554E] hover:bg-[#E6E2DA] hover:text-[#121212]"
                }`}
              >
                {era.year}
              </button>
            ))}
          </div>
        </div>
        <p className="max-w-md text-xs leading-snug text-[#3F3D39]">
          <strong className="text-[#121212]">{activeEra.label}:</strong> {activeEra.note}
        </p>
      </div>

      {/* View Switcher & Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6E2DA] pb-2.5">
        <div role="tablist" aria-label="Mode tampilan grafik pengetahuan" className="flex flex-wrap gap-1">
          {(
            [
              { id: "timeline", label: "Timeline Historis", icon: GitBranch },
              { id: "force", label: "Jaringan Force-Directed", icon: Network },
              { id: "flows", label: "Aliran Antar-Mazhab & Sentralitas", icon: Route },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={activeTab === tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === tab.id
                    ? "bg-[#E3120B] text-white"
                    : "text-[#3F3D39] hover:bg-[#EDE9E0]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <label htmlFor="graph-sizing-select" className="text-[11px] text-[#59554E]">
            Ukuran simpul:
          </label>
          <select
            id="graph-sizing-select"
            value={sizingMode}
            onChange={(e) => setSizingMode(e.target.value as SizingMode)}
            className="rounded border border-[#C9C3B8] bg-white px-2 py-1 text-xs text-[#121212]"
          >
            <option value="pagerank">PageRank Sentralitas</option>
            <option value="inDegree">Jumlah Sitasi Masuk</option>
            <option value="uniform">Seragam</option>
          </select>

          {activeTab === "timeline" && (
            <button
              type="button"
              onClick={() => setPulseEnabled((v) => !v)}
              className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap ${
                pulseEnabled
                  ? "border-[#006BA2] bg-[#EFF6FF] text-[#006BA2]"
                  : "border-[#D6D1C7] bg-white text-[#59554E]"
              }`}
            >
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              Animasi Pulsa
            </button>
          )}
        </div>
      </div>

      {/* School & Relation Filter Bar */}
      {activeTab !== "flows" && (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
          <div className="flex flex-wrap items-center gap-1.5 lg:col-span-8">
            <span className="mr-1 text-[11px] font-semibold text-[#59554E]">Mazhab:</span>
            {ECONOMIC_SCHOOLS.map((school) => {
              const active = activeSchools.includes(school.id);
              return (
                <button
                  key={school.id}
                  type="button"
                  onClick={() => toggleSchool(school.id)}
                  className={`inline-flex items-center gap-1.5 rounded border px-2 py-1 text-[11px] font-medium transition-opacity whitespace-nowrap shrink-0 ${
                    active
                      ? "border-[#C9C3B8] bg-white text-[#121212]"
                      : "border-[#E6E2DA] bg-[#FAF8F4] text-[#9E978A] opacity-60"
                  }`}
                >
                  <span
                    className="inline-block h-2 w-2 rounded-full"
                    style={{ backgroundColor: school.color }}
                    aria-hidden="true"
                  />
                  {school.label}
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-1.5 lg:col-span-4 lg:justify-end">
            <span className="text-[11px] font-semibold text-[#59554E]">Relasi:</span>
            {ALL_RELATION_IDS.map((rel) => {
              const meta = CITATION_RELATION_META[rel];
              const active = activeRelations.includes(rel);
              return (
                <button
                  key={rel}
                  type="button"
                  onClick={() => toggleRelation(rel)}
                  className={`rounded border px-2 py-1 text-[11px] font-medium whitespace-nowrap shrink-0 ${
                    active
                      ? "bg-white text-[#121212]"
                      : "border-[#E6E2DA] bg-[#FAF8F4] text-[#9E978A] opacity-60"
                  }`}
                  style={active ? { borderColor: meta.color, color: meta.color } : undefined}
                >
                  {meta.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Main Content Stage */}
      {activeTab !== "flows" ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
          {/* Interactive Graph Canvas */}
          <div className="space-y-4 lg:col-span-8">
            <ChartContainer
              title={
                activeTab === "timeline"
                  ? "Peta Evolusi Kronologis Teori Ekonomi (1776–2018)"
                  : "Topologi Jaringan Sitasi Interaktif (Force-Directed Physics)"
              }
              subtitle={
                activeTab === "timeline"
                  ? "Klik simpul untuk menyorot tetangga sitasi langsung. Garis putus-putus merah menandakan kritik/revisi, garis biru pengembangan, ungu sintesis."
                  : "Seret simpul atau zoom/pan kanvas untuk mengeksplorasi klaster dan jembatan antar-mazhab."
              }
              option={activeTab === "timeline" ? timelineOption : forceOption}
              height={460}
              onChartClick={handleChartClick}
            />

            {/* Genealogy Pathfinder Toolbar */}
            <div className="rounded-lg border border-[#D6D1C7] bg-[#FAF8F4] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h4 className="font-serif text-sm font-bold text-[#121212]">
                    Pelacak Jalur Evolusi (Genealogy Pathfinder)
                  </h4>
                  <p className="text-[11px] text-[#59554E]">
                    Temukan rantai sitasi terarah terpendek dari teori leluhur menuju teori modern.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <select
                    aria-label="Teori asal"
                    value={pathStartId}
                    onChange={(e) => setPathStartId(e.target.value)}
                    className="rounded border border-[#C9C3B8] bg-white px-2 py-1 text-xs text-[#121212]"
                  >
                    {CITATION_NODES.map((n) => (
                      <option key={n.id} value={n.id}>
                        {n.shortLabel}
                      </option>
                    ))}
                  </select>
                  <ArrowRight className="h-3.5 w-3.5 text-[#59554E]" aria-hidden="true" />
                  <select
                    aria-label="Teori tujuan"
                    value={pathEndId}
                    onChange={(e) => setPathEndId(e.target.value)}
                    className="rounded border border-[#C9C3B8] bg-white px-2 py-1 text-xs text-[#121212]"
                  >
                    {CITATION_NODES.map((n) => (
                      <option key={n.id} value={n.id}>
                        {n.shortLabel}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      setMaxYear(2018);
                      setActiveSchools(ALL_SCHOOL_IDS);
                      setActiveRelations(ALL_RELATION_IDS);
                      setHighlightPath((v) => !v);
                    }}
                    className={`rounded-md px-3 py-1 text-xs font-semibold whitespace-nowrap shrink-0 ${
                      highlightPath
                        ? "bg-[#E3120B] text-white"
                        : "border border-[#121212] bg-white text-[#121212] hover:bg-[#121212] hover:text-white"
                    }`}
                  >
                    {highlightPath ? "Sembunyikan Sorotan" : "Sorot Jalur"}
                  </button>
                </div>
              </div>

              {genealogyPath ? (
                <div className="space-y-2 border-t border-[#E6E2DA] pt-2.5">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    {genealogyPath.nodeIds.map((nid, idx) => {
                      const n = nodeMap.get(nid);
                      return (
                        <span key={nid} className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedNodeId(nid)}
                            className="rounded border border-[#D6D1C7] bg-white px-2 py-0.5 font-semibold text-[#121212] hover:border-[#E3120B] hover:text-[#E3120B]"
                          >
                            {n?.shortLabel ?? nid}
                          </button>
                          {idx < genealogyPath.nodeIds.length - 1 && (
                            <ArrowRight className="h-3 w-3 text-[#E3120B]" aria-hidden="true" />
                          )}
                        </span>
                      );
                    })}
                  </div>
                  {genealogyPath.edges.length > 0 && (
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 text-[11px] text-[#3F3D39]">
                      {genealogyPath.edges.map((e, idx) => (
                        <div key={`${e.source}-${e.target}`} className="rounded border border-[#E6E2DA] bg-white px-2.5 py-2">
                          <div className="font-semibold text-[#121212]">
                            {idx + 1}. {nodeMap.get(e.source)?.shortLabel} → {nodeMap.get(e.target)?.shortLabel}{" "}
                            <span style={{ color: CITATION_RELATION_META[e.relation].color }}>
                              ({CITATION_RELATION_META[e.relation].label})
                            </span>
                          </div>
                          <p className="mt-0.5 text-[#59554E]">{e.note}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <p className="border-t border-[#E6E2DA] pt-2 text-xs text-[#59554E]">
                  Tidak ada jalur sitasi terarah dari {nodeMap.get(pathStartId)?.shortLabel} ke{" "}
                  {nodeMap.get(pathEndId)?.shortLabel}. Coba pilih teori yang lebih awal sebagai titik asal.
                </p>
              )}
            </div>
          </div>

          {/* Node Inspector Side Panel */}
          <aside className="rounded-lg border border-[#D6D1C7] bg-white p-4 space-y-4 lg:col-span-4">
            <div className="border-b border-[#E6E2DA] pb-3">
              <div className="flex items-center justify-between gap-2 text-[11px] text-[#59554E]">
                <span
                  className="font-semibold"
                  style={{ color: schoolMap.get(selectedNode.school)?.color }}
                >
                  {schoolMap.get(selectedNode.school)?.label}
                </span>
                <span className="font-mono-tabular">
                  {selectedNode.year} · JEL {selectedNode.jelCode}
                </span>
              </div>
              <h4 className="mt-1 font-serif text-lg font-bold leading-snug text-[#121212]">
                {selectedNode.titleId}
              </h4>
              <div className="mt-0.5 text-xs font-medium text-[#59554E]">
                {selectedNode.economist}
              </div>
            </div>

            <p className="text-xs leading-relaxed text-[#3F3D39]">
              {selectedNode.summaryId}
            </p>

            <div className="rounded-md bg-[#121212] px-3 py-2.5 text-[#FAF8F5]">
              <div className="text-[10px] text-[#A8A29E]">Persamaan Inti</div>
              <div className="font-mono-tabular mt-0.5 text-xs font-semibold text-[#FDE68A] break-words">
                {selectedNode.formula}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center text-xs">
              <div className="rounded border border-[#E6E2DA] bg-[#FAF8F4] py-2">
                <div className="text-[10px] text-[#59554E]">PageRank</div>
                <div className="font-mono-tabular text-sm font-bold text-[#121212]">
                  {fullMetrics[selectedNode.id]?.pageRank ?? 0}
                </div>
              </div>
              <div className="rounded border border-[#E6E2DA] bg-[#FAF8F4] py-2">
                <div className="text-[10px] text-[#59554E]">Dirujuk Oleh</div>
                <div className="font-mono-tabular text-sm font-bold text-[#006BA2]">
                  {neighborhood.descendants.length}
                </div>
              </div>
              <div className="rounded border border-[#E6E2DA] bg-[#FAF8F4] py-2">
                <div className="text-[10px] text-[#59554E]">Merujuk Ke</div>
                <div className="font-mono-tabular text-sm font-bold text-[#146C43]">
                  {neighborhood.ancestors.length}
                </div>
              </div>
            </div>

            <div className="text-[11px] text-[#59554E]">
              <strong className="text-[#121212]">Karya Utama:</strong>{" "}
              {selectedNode.landmarkWork}
            </div>

            {onJumpToCatalogTheory && (
              <button
                type="button"
                onClick={() => onJumpToCatalogTheory(selectedNode.searchKeyword)}
                className="btn-red-gradient w-full rounded-md px-3 py-2 text-xs font-semibold"
              >
                Cari &amp; Buka di Laboratorium Teori
              </button>
            )}

            {/* Direct Lineage Lists */}
            <div className="space-y-3 border-t border-[#E6E2DA] pt-3 text-xs">
              <div>
                <div className="mb-1.5 font-semibold text-[#121212]">
                  Akar Pemikiran ({neighborhood.ancestors.length})
                </div>
                {neighborhood.ancestors.length === 0 ? (
                  <div className="text-[11px] text-[#59554E]">Teori fondasional awal pada peta ini.</div>
                ) : (
                  <div className="space-y-1">
                    {neighborhood.ancestors.map((e) => (
                      <button
                        key={`anc-${e.source}`}
                        type="button"
                        onClick={() => setSelectedNodeId(e.source)}
                        className="flex w-full items-center justify-between gap-2 rounded border border-[#E6E2DA] bg-[#FAF8F4] px-2.5 py-1.5 text-left hover:border-[#121212]"
                      >
                        <span className="truncate font-medium text-[#121212]">
                          {nodeMap.get(e.source)?.shortLabel}
                        </span>
                        <span
                          className="shrink-0 text-[10px] font-semibold"
                          style={{ color: CITATION_RELATION_META[e.relation].color }}
                        >
                          {CITATION_RELATION_META[e.relation].label}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <div className="mb-1.5 font-semibold text-[#121212]">
                  Melahirkan / Menginspirasi ({neighborhood.descendants.length})
                </div>
                {neighborhood.descendants.length === 0 ? (
                  <div className="text-[11px] text-[#59554E]">Teori mutakhir (ujung frontier) pada peta ini.</div>
                ) : (
                  <div className="space-y-1">
                    {neighborhood.descendants.map((e) => (
                      <button
                        key={`desc-${e.target}`}
                        type="button"
                        onClick={() => setSelectedNodeId(e.target)}
                        className="flex w-full items-center justify-between gap-2 rounded border border-[#E6E2DA] bg-[#FAF8F4] px-2.5 py-1.5 text-left hover:border-[#121212]"
                      >
                        <span className="truncate font-medium text-[#121212]">
                          {nodeMap.get(e.target)?.shortLabel}
                        </span>
                        <span
                          className="shrink-0 text-[10px] font-semibold"
                          style={{ color: CITATION_RELATION_META[e.relation].color }}
                        >
                          {CITATION_RELATION_META[e.relation].label}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </aside>
        </div>
      ) : (
        /* TAB 3: INTER-SCHOOL SANKEY FLOWS & CENTRALITY RANKING */
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
          <div className="lg:col-span-6">
            <ChartContainer
              title="Diagram Sankey: Aliran Gagasan Antar-Mazhab"
              subtitle="Ketebalan pita menunjukkan bobot agregat sitasi historis lintas aliran pemikiran"
              option={sankeyOption}
              height={390}
            />
          </div>

          <div className="overflow-x-auto rounded-lg border border-[#D6D1C7] bg-white lg:col-span-6">
            <div className="border-b border-[#E6E2DA] bg-[#FAF8F4] px-3.5 py-2.5">
              <h4 className="font-serif text-sm font-bold text-[#121212]">
                Peringkat Sentralitas &amp; Pengaruh Historis (PageRank)
              </h4>
            </div>
            <table className="w-full min-w-[460px] text-xs">
              <thead>
                <tr className="border-b border-[#E6E2DA] bg-[#FAF8F4] text-left">
                  <th className="px-3 py-2">Teori</th>
                  <th className="px-3 py-2">Mazhab</th>
                  <th className="px-3 py-2 text-right">PageRank</th>
                  <th className="px-3 py-2 text-right">Sitasi Masuk</th>
                  <th className="px-3 py-2 text-right">Lintas Mazhab</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDE9E0]">
                {rankedTheories.map(({ node, m }) => (
                  <tr
                    key={node.id}
                    className="cursor-pointer hover:bg-[#FEF2F2]/50"
                    onClick={() => {
                      setSelectedNodeId(node.id);
                      setActiveTab("timeline");
                    }}
                  >
                    <td className="px-3 py-2 font-semibold text-[#121212]">
                      {node.shortLabel}
                    </td>
                    <td className="px-3 py-2 text-[#59554E]">
                      {schoolMap.get(node.school)?.label}
                    </td>
                    <td className="font-mono-tabular px-3 py-2 text-right font-bold text-[#E3120B]">
                      {m?.pageRank ?? 0}
                    </td>
                    <td className="font-mono-tabular px-3 py-2 text-right text-[#006BA2]">
                      {m?.inDegree ?? 0}
                    </td>
                    <td className="font-mono-tabular px-3 py-2 text-right text-[#146C43]">
                      {m?.crossSchoolLinks ?? 0}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
