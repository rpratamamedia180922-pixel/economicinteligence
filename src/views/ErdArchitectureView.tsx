import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  Check,
  Copy,
  Download,
  ExternalLink,
  GitBranch,
  KeyRound,
  Layers,
  Link2,
  Maximize2,
  Network,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Route,
  Search,
  Table2,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { KpiCard, SectionHeader } from "../components/UiPrimitives";
import { apiFetch } from "../lib/apiClient";
import {
  ERD_DOMAINS,
  ERD_RELATIONS,
  ERD_TABLES,
  ErdDomainId,
  ErdTableDef,
  WEB_PIPELINE_EDGES,
  WEB_PIPELINE_NODES,
  findJoinPath,
  generateMermaidErd,
  generateSqlJoinQuery,
} from "../lib/erdSchemaRegistry";
import { formatNumber } from "../lib/formatters";
import { NavSectionId } from "../store/useAppStore";

interface ErdTelemetryPayload {
  generatedAt: string;
  latencyMs: number;
  tableCount: number;
  fkCount: number;
  totalRows: number;
  rowCountsByTable: Record<string, number>;
}

type ScopeMode = "blueprint" | "all_79" | ErdDomainId;
type ErdLens = "diagram" | "pipeline" | "explorer";

const CARD_WIDTH = 276;
const CARD_HEADER_H = 44;
const ROW_H = 22;

function estimateCardHeight(t: ErdTableDef): number {
  return CARD_HEADER_H + Math.min(t.columns.length, 6) * ROW_H + 28;
}

function computePositionsForScope(
  scope: ScopeMode,
  tables: ErdTableDef[]
): Record<string, { x: number; y: number }> {
  const pos: Record<string, { x: number; y: number }> = {};
  if (scope === "blueprint") {
    for (const t of tables) {
      if (t.blueprintPos) pos[t.id] = { ...t.blueprintPos };
    }
    return pos;
  }

  if (scope !== "all_79") {
    // Domain-focused clean 3-column layout with generous spacing
    const cols = 3;
    const colGap = 350;
    const rowY = [40, 40, 40];
    tables.forEach((t, idx) => {
      const c = idx % cols;
      pos[t.id] = { x: 40 + c * colGap, y: rowY[c] };
      rowY[c] += estimateCardHeight(t) + 54;
    });
    return pos;
  }

  // All 79 tables grouped by domain into 4 spacious domain-cluster columns
  const colGroups: ErdDomainId[][] = [
    ["enterprise_rbac", "module_registry"],
    ["master_ingestion", "finance_scenarios"],
    ["phase4_econometrics", "research_custom"],
    ["phase5_forecasting", "risk_ai_reports"],
  ];

  colGroups.forEach((domains, colIdx) => {
    let cursorY = 48;
    const baseX = 48 + colIdx * 660;
    for (const d of domains) {
      const domTables = tables.filter((t) => t.domain === d);
      domTables.forEach((t, i) => {
        const subCol = i % 2;
        const x = baseX + subCol * 315;
        const y = cursorY + Math.floor(i / 2) * 235;
        pos[t.id] = { x, y };
      });
      cursorY += Math.ceil(domTables.length / 2) * 235 + 80;
    }
  });

  return pos;
}

export function ErdArchitectureView({
  onNavigate,
}: {
  onNavigate: (nav: NavSectionId) => void;
}) {
  const [lens, setLens] = useState<ErdLens>("diagram");
  const [scope, setScope] = useState<ScopeMode>("blueprint");
  const [searchQuery, setSearchQuery] = useState("");
  const [showLogicalLinks, setShowLogicalLinks] = useState(true);
  const [animateFlow, setAnimateFlow] = useState(true);

  // Pan, zoom, and custom node drag offsets
  const [zoom, setZoom] = useState(0.76);
  const [pan, setPan] = useState({ x: 24, y: 20 });
  const [customOffsets, setCustomOffsets] = useState<Record<string, { x: number; y: number }>>({});
  const [selectedTableId, setSelectedTableId] = useState<string>("economic_indicators");
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [hoveredTableId, setHoveredTableId] = useState<string | null>(null);

  // Dragging refs
  const panDragRef = useRef<{ active: boolean; startX: number; startY: number; origX: number; origY: number }>({
    active: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });
  const nodeDragRef = useRef<{ tableId: string | null; startX: number; startY: number; origX: number; origY: number }>({
    tableId: null,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });

  // Live DB telemetry state
  const [telemetry, setTelemetry] = useState<ErdTelemetryPayload | null>(null);
  const [telemetryLoading, setTelemetryLoading] = useState(true);
  const [copiedMermaid, setCopiedMermaid] = useState(false);

  // Pipeline lens interactive focus
  const [activePipelineNodeId, setActivePipelineNodeId] = useState<string>("db_master");

  // Join path finder state
  const [pathStart, setPathStart] = useState<string>("economic_sources");
  const [pathEnd, setPathEnd] = useState<string>("ai_agent_runs");
  const [copiedSql, setCopiedSql] = useState(false);
  const [matrixSearch, setMatrixSearch] = useState("");
  const [matrixDomainFilter, setMatrixDomainFilter] = useState<string>("ALL");

  const loadTelemetry = async () => {
    setTelemetryLoading(true);
    try {
      const res = await apiFetch<ErdTelemetryPayload>("/api/v1/system/erd-telemetry");
      setTelemetry(res);
    } catch {
      // non-fatal fallback if offline
    } finally {
      setTelemetryLoading(false);
    }
  };

  useEffect(() => {
    void loadTelemetry();
  }, []);

  const domainMap = useMemo(() => new Map(ERD_DOMAINS.map((d) => [d.id, d])), []);
  const tableMap = useMemo(() => new Map(ERD_TABLES.map((t) => [t.id, t])), []);

  const visibleTables = useMemo(() => {
    if (scope === "blueprint") return ERD_TABLES.filter((t) => t.coreBlueprint);
    if (scope === "all_79") return ERD_TABLES;
    return ERD_TABLES.filter((t) => t.domain === scope);
  }, [scope]);

  const basePositions = useMemo(
    () => computePositionsForScope(scope, visibleTables),
    [scope, visibleTables]
  );

  const nodePositions = useMemo(() => {
    const merged: Record<string, { x: number; y: number }> = {};
    for (const t of visibleTables) {
      merged[t.id] = customOffsets[t.id] ?? basePositions[t.id] ?? { x: 40, y: 40 };
    }
    return merged;
  }, [visibleTables, basePositions, customOffsets]);

  const visibleTableSet = useMemo(() => new Set(visibleTables.map((t) => t.id)), [visibleTables]);

  const visibleRelations = useMemo(() => {
    return ERD_RELATIONS.filter((r) => {
      if (!visibleTableSet.has(r.fromTable) || !visibleTableSet.has(r.toTable)) return false;
      if (!showLogicalLinks && r.isLogical) return false;
      return true;
    });
  }, [visibleTableSet, showLogicalLinks]);

  const canvasBounds = useMemo(() => {
    let maxX = 1100;
    let maxY = 760;
    for (const t of visibleTables) {
      const p = nodePositions[t.id];
      if (!p) continue;
      maxX = Math.max(maxX, p.x + CARD_WIDTH + 120);
      maxY = Math.max(maxY, p.y + estimateCardHeight(t) + 120);
    }
    return { width: maxX, height: maxY };
  }, [visibleTables, nodePositions]);

  // Reset layout & zoom gracefully when switching scope
  const handleChangeScope = (nextScope: ScopeMode) => {
    setScope(nextScope);
    setCustomOffsets({});
    setSelectedEdgeId(null);
    if (nextScope === "blueprint") {
      setZoom(0.76);
      setPan({ x: 24, y: 20 });
    } else if (nextScope === "all_79") {
      setZoom(0.46);
      setPan({ x: 18, y: 18 });
    } else {
      setZoom(0.92);
      setPan({ x: 24, y: 20 });
    }
    const first =
      nextScope === "blueprint"
        ? "economic_indicators"
        : nextScope === "all_79"
        ? "organizations"
        : ERD_TABLES.find((t) => t.domain === nextScope)?.id ?? "economic_indicators";
    setSelectedTableId(first);
  };

  const activeFocusTable = hoveredTableId ?? selectedTableId;

  const connectedEdgeIds = useMemo(() => {
    const set = new Set<string>();
    if (!activeFocusTable && !selectedEdgeId) return set;
    for (const r of visibleRelations) {
      if (selectedEdgeId && r.id === selectedEdgeId) {
        set.add(r.id);
      } else if (activeFocusTable && (r.fromTable === activeFocusTable || r.toTable === activeFocusTable)) {
        set.add(r.id);
      }
    }
    return set;
  }, [visibleRelations, activeFocusTable, selectedEdgeId]);

  const searchMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return null;
    const set = new Set<string>();
    for (const t of visibleTables) {
      if (
        t.id.toLowerCase().includes(q) ||
        t.titleId.toLowerCase().includes(q) ||
        t.columns.some((c) => c.name.toLowerCase().includes(q))
      ) {
        set.add(t.id);
      }
    }
    return set;
  }, [searchQuery, visibleTables]);

  const selectedTable = tableMap.get(selectedTableId) ?? ERD_TABLES[0];
  const selectedEdge = ERD_RELATIONS.find((r) => r.id === selectedEdgeId) ?? null;

  const selectedIncoming = useMemo(
    () => ERD_RELATIONS.filter((r) => r.toTable === selectedTable.id),
    [selectedTable.id]
  );
  const selectedOutgoing = useMemo(
    () => ERD_RELATIONS.filter((r) => r.fromTable === selectedTable.id),
    [selectedTable.id]
  );

  // Compute SVG geometry for each visible relation
  const renderedEdges = useMemo(() => {
    return visibleRelations.map((rel, idx) => {
      const fromPos = nodePositions[rel.fromTable];
      const toPos = nodePositions[rel.toTable];
      const fromTbl = tableMap.get(rel.fromTable);
      const toTbl = tableMap.get(rel.toTable);
      if (!fromPos || !toPos || !fromTbl || !toTbl) return null;

      const fromH = estimateCardHeight(fromTbl);
      const toH = estimateCardHeight(toTbl);

      const fromCx = fromPos.x + CARD_WIDTH / 2;
      const fromCy = fromPos.y + fromH / 2;
      const toCx = toPos.x + CARD_WIDTH / 2;
      const toCy = toPos.y + toH / 2;

      const dx = toCx - fromCx;
      const dy = toCy - fromCy;

      let x1: number;
      let y1: number;
      let x2: number;
      let y2: number;
      let cx1: number;
      let cy1: number;
      let cx2: number;
      let cy2: number;

      // Slight deterministic offset per edge index to separate parallel connectors cleanly
      const jitter = ((idx % 5) - 2) * 8;

      if (Math.abs(dx) >= Math.abs(dy) * 0.85) {
        // Horizontal connection
        const goRight = dx >= 0;
        x1 = goRight ? fromPos.x + CARD_WIDTH : fromPos.x;
        x2 = goRight ? toPos.x : toPos.x + CARD_WIDTH;
        y1 = fromCy + jitter;
        y2 = toCy + jitter;
        const span = Math.max(60, Math.abs(x2 - x1) * 0.45);
        cx1 = goRight ? x1 + span : x1 - span;
        cx2 = goRight ? x2 - span : x2 + span;
        cy1 = y1;
        cy2 = y2;
      } else {
        // Vertical connection
        const goDown = dy >= 0;
        x1 = fromCx + jitter;
        x2 = toCx + jitter;
        y1 = goDown ? fromPos.y + fromH : fromPos.y;
        y2 = goDown ? toPos.y : toPos.y + toH;
        const span = Math.max(55, Math.abs(y2 - y1) * 0.45);
        cx1 = x1;
        cx2 = x2;
        cy1 = goDown ? y1 + span : y1 - span;
        cy2 = goDown ? y2 - span : y2 + span;
      }

      const pathD = `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${cx1.toFixed(1)} ${cy1.toFixed(1)}, ${cx2.toFixed(1)} ${cy2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
      const midX = (x1 + 3 * cx1 + 3 * cx2 + x2) / 8;
      const midY = (y1 + 3 * cy1 + 3 * cy2 + y2) / 8;

      return { rel, pathD, midX, midY, x1, y1, x2, y2 };
    }).filter((x): x is NonNullable<typeof x> => Boolean(x));
  }, [visibleRelations, nodePositions, tableMap]);

  // Pointer handlers for canvas pan & node dragging
  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("[data-erd-node]")) return;
    panDragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: pan.x,
      origY: pan.y,
    };
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (nodeDragRef.current.tableId) {
      const tid = nodeDragRef.current.tableId;
      const dx = (e.clientX - nodeDragRef.current.startX) / zoom;
      const dy = (e.clientY - nodeDragRef.current.startY) / zoom;
      setCustomOffsets((prev) => ({
        ...prev,
        [tid]: {
          x: Math.max(12, Math.round(nodeDragRef.current.origX + dx)),
          y: Math.max(12, Math.round(nodeDragRef.current.origY + dy)),
        },
      }));
      return;
    }
    if (panDragRef.current.active) {
      setPan({
        x: panDragRef.current.origX + (e.clientX - panDragRef.current.startX),
        y: panDragRef.current.origY + (e.clientY - panDragRef.current.startY),
      });
    }
  };

  const handleCanvasPointerUp = () => {
    panDragRef.current.active = false;
    nodeDragRef.current.tableId = null;
  };

  const handleCopyMermaid = async () => {
    const code = generateMermaidErd(visibleTables, visibleRelations);
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = code;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
    setCopiedMermaid(true);
    window.setTimeout(() => setCopiedMermaid(false), 2400);
  };

  const handleExportJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      database: "PostgreSQL (Drizzle ORM)",
      telemetry,
      domains: ERD_DOMAINS,
      tables: ERD_TABLES.map((t) => ({
        ...t,
        liveRowCount: telemetry?.rowCountsByTable[t.id] ?? null,
      })),
      relations: ERD_RELATIONS,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `economic-intelligence-erd-79tables.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Pipeline lens computed focus sets
  const pipelineConnections = useMemo(() => {
    const upstream = new Set<string>();
    const downstream = new Set<string>();
    const walkUp = (id: string) => {
      for (const e of WEB_PIPELINE_EDGES) {
        if (e.to === id && !upstream.has(e.from)) {
          upstream.add(e.from);
          walkUp(e.from);
        }
      }
    };
    const walkDown = (id: string) => {
      for (const e of WEB_PIPELINE_EDGES) {
        if (e.from === id && !downstream.has(e.to)) {
          downstream.add(e.to);
          walkDown(e.to);
        }
      }
    };
    walkUp(activePipelineNodeId);
    walkDown(activePipelineNodeId);
    return { upstream, downstream };
  }, [activePipelineNodeId]);

  const joinPath = useMemo(() => findJoinPath(pathStart, pathEnd), [pathStart, pathEnd]);
  const generatedSql = useMemo(
    () => (joinPath ? generateSqlJoinQuery(pathStart, joinPath) : "-- Tidak ada jalur relasi langsung ditemukan"),
    [pathStart, joinPath]
  );

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(generatedSql);
      setCopiedSql(true);
      window.setTimeout(() => setCopiedSql(false), 2200);
    } catch {
      // ignore
    }
  };

  const filteredMatrixTables = useMemo(() => {
    const q = matrixSearch.trim().toLowerCase();
    return ERD_TABLES.filter((t) => {
      if (matrixDomainFilter !== "ALL" && t.domain !== matrixDomainFilter) return false;
      if (!q) return true;
      return (
        t.id.toLowerCase().includes(q) ||
        t.titleId.toLowerCase().includes(q) ||
        t.descriptionId.toLowerCase().includes(q) ||
        t.columns.some((c) => c.name.toLowerCase().includes(q))
      );
    });
  }, [matrixSearch, matrixDomainFilter]);

  const jumpToTableInErd = (tableId: string) => {
    const tbl = tableMap.get(tableId);
    if (!tbl) return;
    setLens("diagram");
    if (!tbl.coreBlueprint && scope === "blueprint") {
      setScope(tbl.domain);
      setZoom(0.9);
      setPan({ x: 24, y: 20 });
      setCustomOffsets({});
    }
    setSelectedTableId(tableId);
    setSelectedEdgeId(null);
  };

  const physicalFkCount = ERD_RELATIONS.filter((r) => !r.isLogical).length;
  const logicalRelCount = ERD_RELATIONS.filter((r) => r.isLogical).length;

  return (
    <div className="space-y-4">
      <SectionHeader
        title="Peta ERD Mendalam & Relasi Arsitektur Sistem"
        subtitle="Visualisasi animasi hubungan relasional 79 tabel PostgreSQL, Foreign Key & Join Logis, serta aliran data end-to-end dari API resmi hingga Workspace AI."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyMermaid}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#D6D1C7] bg-white/85 px-3 py-1.5 text-xs font-medium text-[#121212] transition-all hover:border-[#006BA2] hover:text-[#006BA2] whitespace-nowrap"
            >
              {copiedMermaid ? <Check className="h-3.5 w-3.5 text-[#146C43]" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedMermaid ? "Mermaid Tersalin!" : "Salin Mermaid ERD"}
            </button>
            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#D6D1C7] bg-white/85 px-3 py-1.5 text-xs font-medium text-[#121212] transition-all hover:border-[#E3120B] whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              Ekspor JSON Skema
            </button>
            <button
              type="button"
              onClick={loadTelemetry}
              disabled={telemetryLoading}
              className="btn-red-gradient inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold disabled:opacity-60 whitespace-nowrap"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${telemetryLoading ? "animate-spin" : ""}`} />
              Segarkan DB
            </button>
          </div>
        }
      />

      {/* Live PostgreSQL Telemetry KPIs */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard
          title="Total Entitas Tabel Skema"
          value={`${ERD_TABLES.length} Tabel`}
          deltaTone="positive"
          deltaText={`8 Domain Arsitektur`}
          meta={[`PG Live: ${telemetry?.tableCount ?? ERD_TABLES.length} tabel`]}
        />
        <KpiCard
          title="Relasi FK & Join Logis"
          value={`${ERD_RELATIONS.length} Relasi`}
          deltaTone="neutral"
          deltaText={`${physicalFkCount} FK Fisik · ${logicalRelCount} Join Logis`}
          meta={[`DB Constraints: ${telemetry?.fkCount ?? physicalFkCount}`]}
        />
        <KpiCard
          title="Total Baris Data Aktual DB"
          value={telemetry ? formatNumber(telemetry.totalRows, 0) : "—"}
          deltaTone="positive"
          deltaText={
            telemetry
              ? `${formatNumber(telemetry.rowCountsByTable["economic_observations"] ?? 0, 0)} observasi seri waktu`
              : "Memuat telemetri PostgreSQL..."
          }
          meta={[telemetry ? `Query Latency ${telemetry.latencyMs}ms` : "PostgreSQL Live"]}
        />
        <KpiCard
          title="Katalog Indikator & Provider"
          value={`${telemetry?.rowCountsByTable["economic_indicators"] ?? 48} Seri`}
          deltaText={`${telemetry?.rowCountsByTable["economic_sources"] ?? 19} Sumber · ${telemetry?.rowCountsByTable["module_registry"] ?? 0} Modul Registry`}
          meta={["Real-Time PostgreSQL"]}
        />
      </div>

      {/* Primary Lens Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: "diagram" as const, label: "Diagram ERD Interaktif & Animasi", icon: Network },
            { id: "pipeline" as const, label: "Aliran Arsitektur Web End-to-End", icon: Layers },
            { id: "explorer" as const, label: "Pelacak Jalur Relasi (BFS) & Matriks 79 Tabel", icon: Route },
          ].map((item) => {
            const Icon = item.icon;
            const active = lens === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setLens(item.id)}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-all whitespace-nowrap ${
                  active
                    ? "btn-red-gradient font-semibold"
                    : "border border-[#D6D1C7] bg-white/85 text-[#3F3D39] hover:border-[#E3120B]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        {lens === "diagram" && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setAnimateFlow((a) => !a)}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#D6D1C7] bg-white/85 px-2.5 py-1.5 text-xs font-medium text-[#121212] hover:border-[#E3120B]"
            >
              {animateFlow ? <Pause className="h-3.5 w-3.5 text-[#E3120B]" /> : <Play className="h-3.5 w-3.5 text-[#146C43]" />}
              {animateFlow ? "Jeda Animasi Aliran" : "Putar Animasi Aliran"}
            </button>
            <button
              type="button"
              onClick={() => setShowLogicalLinks((s) => !s)}
              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition ${
                showLogicalLinks
                  ? "border-[#006BA2] bg-[#EFF6FF] text-[#006BA2]"
                  : "border-[#D6D1C7] bg-white/85 text-[#59554E]"
              }`}
            >
              <Link2 className="h-3.5 w-3.5" />
              {showLogicalLinks ? "Relasi Logis: Tampil" : "Relasi Logis: Sembunyi"}
            </button>
          </div>
        )}
      </div>

      {/* ===================================================================== */}
      {/* LENS 1: INTERACTIVE ANIMATED SVG ERD CANVAS + DEEP INSPECTOR          */}
      {/* ===================================================================== */}
      {lens === "diagram" && (
        <div className="space-y-3">
          {/* Domain / Scope Filter Bar */}
          <div className="glass-bento flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleChangeScope("blueprint")}
                className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition whitespace-nowrap ${
                  scope === "blueprint"
                    ? "bg-[#121212] text-white"
                    : "border border-[#D6D1C7] bg-white text-[#3F3D39] hover:border-[#E3120B]"
                }`}
              >
                Blueprint Inti (21 Entitas Kunci)
              </button>
              <button
                type="button"
                onClick={() => handleChangeScope("all_79")}
                className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition whitespace-nowrap ${
                  scope === "all_79"
                    ? "bg-[#E3120B] text-white"
                    : "border border-[#D6D1C7] bg-white text-[#3F3D39] hover:border-[#E3120B]"
                }`}
              >
                Seluruh 79 Tabel
              </button>
              {ERD_DOMAINS.map((d) => {
                const cnt = ERD_TABLES.filter((t) => t.domain === d.id).length;
                const active = scope === d.id;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => handleChangeScope(d.id)}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition whitespace-nowrap ${
                      active
                        ? "text-white shadow-sm"
                        : "border border-[#D6D1C7] bg-white text-[#3F3D39] hover:border-[#121212]"
                    }`}
                    style={active ? { backgroundColor: d.color } : undefined}
                  >
                    {d.shortLabel} ({cnt})
                  </button>
                );
              })}
            </div>

            <div className="relative min-w-[200px]">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[#59554E]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Sorot tabel atau kolom..."
                className="w-full rounded-md border border-[#D6D1C7] bg-white py-1 pl-8 pr-3 text-xs text-[#121212] outline-none focus:border-[#E3120B]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
            {/* Left 8 cols: Interactive Pan & Zoom SVG+HTML Diagram */}
            <div className="glass-bento relative overflow-hidden xl:col-span-8">
              {/* Top canvas HUD controls */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D6D1C7]/70 px-3.5 py-2 text-[11px]">
                <div className="flex flex-wrap items-center gap-3 text-[#59554E]">
                  <span className="font-semibold text-[#121212]">
                    {visibleTables.length} Entitas · {visibleRelations.length} Garis Relasi
                  </span>
                  <span className="hidden sm:inline">·</span>
                  <span className="hidden sm:inline">Seret latar untuk geser, seret kartu untuk atur posisi, klik garis/tabel untuk inspeksi</span>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setZoom((z) => Math.max(0.32, Number((z - 0.1).toFixed(2))))}
                    title="Perkecil"
                    className="rounded border border-[#D6D1C7] bg-white p-1 text-[#121212] hover:border-[#E3120B]"
                  >
                    <ZoomOut className="h-3.5 w-3.5" />
                  </button>
                  <span className="font-mono-tabular min-w-[46px] text-center text-[11px] font-semibold text-[#121212]">
                    {Math.round(zoom * 100)}%
                  </span>
                  <button
                    type="button"
                    onClick={() => setZoom((z) => Math.min(1.5, Number((z + 0.1).toFixed(2))))}
                    title="Perbesar"
                    className="rounded border border-[#D6D1C7] bg-white p-1 text-[#121212] hover:border-[#E3120B]"
                  >
                    <ZoomIn className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleChangeScope(scope)}
                    title="Reset tata letak & zoom"
                    className="inline-flex items-center gap-1 rounded border border-[#D6D1C7] bg-white px-2 py-1 text-[10px] font-medium text-[#3F3D39] hover:border-[#E3120B]"
                  >
                    <RotateCcw className="h-3 w-3" /> Fit
                  </button>
                </div>
              </div>

              {/* Interactive Canvas Viewport */}
              <div
                onPointerDown={handleCanvasPointerDown}
                onPointerMove={handleCanvasPointerMove}
                onPointerUp={handleCanvasPointerUp}
                onPointerLeave={handleCanvasPointerUp}
                className="relative h-[640px] w-full cursor-grab overflow-hidden bg-[#FAF8F4]/70 active:cursor-grabbing dark:bg-[#161412]"
                style={{
                  backgroundImage:
                    "radial-gradient(circle, rgba(120,113,108,0.22) 1px, transparent 1px)",
                  backgroundSize: "22px 22px",
                }}
              >
                <div
                  style={{
                    transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                    transformOrigin: "0 0",
                    width: canvasBounds.width,
                    height: canvasBounds.height,
                  }}
                  className="relative select-none"
                >
                  {/* SVG Relationship Connectors + Crow's Foot Markers + Animated Pulses */}
                  <svg
                    width={canvasBounds.width}
                    height={canvasBounds.height}
                    className="pointer-events-none absolute inset-0"
                  >
                    <defs>
                      <marker
                        id="erd-arrow-fk"
                        viewBox="0 0 12 12"
                        refX="10"
                        refY="6"
                        markerWidth="8"
                        markerHeight="8"
                        orient="auto-start-reverse"
                      >
                        <path d="M 1 1 L 1 11 M 5 1 L 5 11" stroke="#006BA2" strokeWidth="1.6" fill="none" />
                      </marker>
                      <marker
                        id="erd-crows-many"
                        viewBox="0 0 14 14"
                        refX="2"
                        refY="7"
                        markerWidth="10"
                        markerHeight="10"
                        orient="auto-start-reverse"
                      >
                        <path d="M 13 2 L 2 7 L 13 12 M 2 7 L 13 7" stroke="#E3120B" strokeWidth="1.5" fill="none" />
                      </marker>
                      <marker
                        id="erd-arrow-logical"
                        viewBox="0 0 10 10"
                        refX="8"
                        refY="5"
                        markerWidth="7"
                        markerHeight="7"
                        orient="auto"
                      >
                        <path d="M 1 2 L 9 5 L 1 8 z" fill="#B45309" />
                      </marker>
                    </defs>

                    {renderedEdges.map((item, idx) => {
                      const { rel, pathD, midX, midY } = item;
                      const isConnected = connectedEdgeIds.has(rel.id);
                      const isSelected = selectedEdgeId === rel.id;
                      const dimUnrelated =
                        (Boolean(activeFocusTable) || Boolean(selectedEdgeId)) && !isConnected;

                      const strokeColor = isSelected
                        ? "#E3120B"
                        : isConnected
                        ? rel.isLogical
                          ? "#B45309"
                          : "#006BA2"
                        : rel.isLogical
                        ? "#B45309"
                        : "#78716C";

                      const strokeOpacity = dimUnrelated ? 0.16 : isConnected || isSelected ? 0.96 : 0.48;
                      const strokeWidth = isSelected ? 2.8 : isConnected ? 2.2 : 1.35;

                      return (
                        <g key={rel.id} className="pointer-events-auto">
                          {/* Invisible wider hit target for easy edge clicking */}
                          <path
                            d={pathD}
                            fill="none"
                            stroke="transparent"
                            strokeWidth={14}
                            className="cursor-pointer"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedEdgeId(rel.id);
                            }}
                          />
                          <path
                            id={`edge-path-${rel.id}`}
                            d={pathD}
                            fill="none"
                            stroke={strokeColor}
                            strokeWidth={strokeWidth}
                            strokeOpacity={strokeOpacity}
                            strokeDasharray={rel.isLogical ? "6 4" : undefined}
                            markerStart={rel.cardinality === "1:N" ? "url(#erd-crows-many)" : undefined}
                            markerEnd={rel.isLogical ? "url(#erd-arrow-logical)" : "url(#erd-arrow-fk)"}
                            style={{ transition: "stroke-opacity 180ms ease, stroke-width 180ms ease" }}
                          />

                          {/* Animated flowing data packet along active or all visible edges */}
                          {animateFlow && !dimUnrelated && (
                            <circle
                              r={isConnected ? 4.2 : 2.8}
                              fill={rel.isLogical ? "#B45309" : isConnected ? "#E3120B" : "#006BA2"}
                              opacity={isConnected ? 0.95 : 0.65}
                            >
                              <animateMotion
                                dur={`${isConnected ? 2.2 : 3.4 + (idx % 4) * 0.5}s`}
                                repeatCount="indefinite"
                                path={pathD}
                              />
                            </circle>
                          )}

                          {/* Relationship label chip when focused/selected */}
                          {(isConnected || isSelected) && (
                            <g
                              transform={`translate(${midX}, ${midY})`}
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedEdgeId(rel.id);
                              }}
                              className="cursor-pointer"
                            >
                              <rect
                                x={-44}
                                y={-10}
                                width={88}
                                height={20}
                                rx={4}
                                fill={isSelected ? "#E3120B" : "#FFFFFF"}
                                stroke={strokeColor}
                                strokeWidth={1}
                              />
                              <text
                                textAnchor="middle"
                                dominantBaseline="central"
                                fontSize={9.5}
                                fontFamily="IBM Plex Mono, monospace"
                                fontWeight={700}
                                fill={isSelected ? "#FFFFFF" : "#121212"}
                              >
                                {rel.cardinality} · {rel.fromCol.slice(0, 8)}
                              </text>
                            </g>
                          )}
                        </g>
                      );
                    })}
                  </svg>

                  {/* Interactive Entity Cards */}
                  {visibleTables.map((tbl) => {
                    const pos = nodePositions[tbl.id];
                    if (!pos) return null;
                    const dom = domainMap.get(tbl.domain);
                    const isSelected = selectedTableId === tbl.id;
                    const isMatchedSearch = searchMatches ? searchMatches.has(tbl.id) : true;
                    const isNeighbor =
                      activeFocusTable === tbl.id ||
                      visibleRelations.some(
                        (r) =>
                          (r.fromTable === activeFocusTable && r.toTable === tbl.id) ||
                          (r.toTable === activeFocusTable && r.fromTable === tbl.id)
                      );
                    const rowCount = telemetry?.rowCountsByTable[tbl.id];

                    return (
                      <div
                        key={tbl.id}
                        data-erd-node={tbl.id}
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          setSelectedTableId(tbl.id);
                          setSelectedEdgeId(null);
                          nodeDragRef.current = {
                            tableId: tbl.id,
                            startX: e.clientX,
                            startY: e.clientY,
                            origX: pos.x,
                            origY: pos.y,
                          };
                        }}
                        onMouseEnter={() => setHoveredTableId(tbl.id)}
                        onMouseLeave={() => setHoveredTableId(null)}
                        style={{
                          left: pos.x,
                          top: pos.y,
                          width: CARD_WIDTH,
                          opacity:
                            searchMatches && !isMatchedSearch
                              ? 0.28
                              : activeFocusTable && !isNeighbor
                              ? 0.5
                              : 1,
                        }}
                        className={`absolute cursor-move rounded-lg border bg-white shadow-sm transition-shadow dark:bg-[#1E1B18] ${
                          isSelected
                            ? "z-20 border-[#E3120B] ring-2 ring-[#E3120B]/35 shadow-md"
                            : isNeighbor && activeFocusTable
                            ? "z-10 border-[#006BA2] shadow-md"
                            : "border-[#D6D1C7] hover:border-[#121212]"
                        }`}
                      >
                        {/* Entity Header Bar */}
                        <div
                          className="flex items-center justify-between gap-2 rounded-t-[7px] px-2.5 py-1.5 text-white"
                          style={{ backgroundColor: dom?.color ?? "#121212" }}
                        >
                          <div className="min-w-0">
                            <div className="font-mono-tabular truncate text-[11px] font-bold">
                              {tbl.id}
                            </div>
                            <div className="truncate text-[9.5px] text-white/85">
                              {tbl.titleId}
                            </div>
                          </div>
                          <span className="font-mono-tabular shrink-0 rounded bg-black/25 px-1.5 py-0.5 text-[9.5px] font-semibold">
                            {rowCount !== undefined ? `${formatNumber(rowCount, 0)}r` : `${tbl.totalColumnCount}c`}
                          </span>
                        </div>

                        {/* Columns List */}
                        <div className="divide-y divide-[#EDE9E0]/80 px-2 py-1 text-[10.5px] dark:divide-[#312D28]">
                          {tbl.columns.slice(0, 6).map((col) => (
                            <div key={col.name} className="flex items-center justify-between gap-1.5 py-0.5">
                              <span className="flex min-w-0 items-center gap-1">
                                {col.key ? (
                                  <span
                                    className={`font-mono-tabular shrink-0 rounded px-1 text-[8.5px] font-bold ${
                                      col.key.includes("PK")
                                        ? "bg-[#FEF2F2] text-[#B91C1C]"
                                        : col.key === "FK"
                                        ? "bg-[#EFF6FF] text-[#006BA2]"
                                        : "bg-[#F4F1EA] text-[#59554E]"
                                    }`}
                                  >
                                    {col.key}
                                  </span>
                                ) : (
                                  <span className="w-4 shrink-0 text-center text-[#A8A29E]">·</span>
                                )}
                                <span className="font-mono-tabular truncate text-[#121212] dark:text-[#F4F1EA]">
                                  {col.name}
                                </span>
                              </span>
                              <span className="font-mono-tabular shrink-0 text-[9.5px] text-[#59554E]">
                                {col.type}
                              </span>
                            </div>
                          ))}
                        </div>

                        {/* Footer metadata */}
                        <div className="flex items-center justify-between border-t border-[#EDE9E0] px-2.5 py-1 text-[9.5px] text-[#59554E] dark:border-[#312D28]">
                          <span>{tbl.totalColumnCount} kolom total</span>
                          <span>{dom?.shortLabel}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Canvas Legend Overlay */}
                <div className="pointer-events-none absolute bottom-3 left-3 flex flex-wrap items-center gap-3 rounded-md border border-[#D6D1C7] bg-white/90 px-3 py-1.5 text-[10.5px] text-[#3F3D39] backdrop-blur dark:bg-[#1E1B18]/90">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="inline-block h-0.5 w-5 bg-[#006BA2]" /> Foreign Key Fisik (1:N)
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="inline-block h-0.5 w-5 border-t-2 border-dashed border-[#B45309]" /> Relasi Logis / Kode
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="inline-block h-2 w-2 rounded-full bg-[#E3120B]" /> Aliran Data Live
                  </span>
                </div>
              </div>
            </div>

            {/* Right 4 cols: Deep Entity & Relation Inspector */}
            <div className="glass-bento flex flex-col justify-between space-y-4 p-4 xl:col-span-4">
              {selectedEdge ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold tracking-wide text-[#E3120B] uppercase">
                      Inspeksi Garis Relasi
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedEdgeId(null)}
                      className="text-xs font-medium text-[#006BA2] hover:underline"
                    >
                      Kembali ke Tabel
                    </button>
                  </div>
                  <div className="rounded-md border border-[#D6D1C7] bg-[#F7F5F0]/80 p-3">
                    <div className="font-mono-tabular text-xs font-bold text-[#121212]">
                      {selectedEdge.fromTable}.{selectedEdge.fromCol}
                    </div>
                    <div className="my-1 flex items-center gap-1.5 text-[11px] text-[#59554E]">
                      <ArrowRight className="h-3.5 w-3.5 text-[#E3120B]" />
                      <span>
                        {selectedEdge.cardinality} · {selectedEdge.isLogical ? "Relasi Logis" : `ON DELETE ${selectedEdge.onDelete.toUpperCase()}`}
                      </span>
                    </div>
                    <div className="font-mono-tabular text-xs font-bold text-[#006BA2]">
                      {selectedEdge.toTable}.{selectedEdge.toCol}
                    </div>
                    <p className="mt-2 text-xs text-[#3F3D39]">{selectedEdge.labelId}</p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => jumpToTableInErd(selectedEdge.fromTable)}
                      className="flex-1 rounded border border-[#D6D1C7] bg-white px-2.5 py-1.5 text-xs font-medium text-[#121212] hover:border-[#E3120B]"
                    >
                      Buka {selectedEdge.fromTable}
                    </button>
                    <button
                      type="button"
                      onClick={() => jumpToTableInErd(selectedEdge.toTable)}
                      className="flex-1 rounded border border-[#D6D1C7] bg-white px-2.5 py-1.5 text-xs font-medium text-[#121212] hover:border-[#006BA2]"
                    >
                      Buka {selectedEdge.toTable}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3.5">
                  <div className="border-b border-[#EDE9E0] pb-3">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="font-mono-tabular text-xs font-bold"
                        style={{ color: domainMap.get(selectedTable.domain)?.color ?? "#E3120B" }}
                      >
                        {domainMap.get(selectedTable.domain)?.labelId}
                      </span>
                      <span className="font-mono-tabular text-[11px] font-semibold text-[#59554E]">
                        {telemetry?.rowCountsByTable[selectedTable.id] !== undefined
                          ? `${formatNumber(telemetry.rowCountsByTable[selectedTable.id], 0)} baris live`
                          : `${selectedTable.totalColumnCount} kolom`}
                      </span>
                    </div>
                    <h3 className="font-serif mt-1 text-base font-bold text-[#121212]">
                      {selectedTable.id}
                    </h3>
                    <div className="text-xs font-medium text-[#3F3D39]">{selectedTable.titleId}</div>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#59554E]">
                      {selectedTable.descriptionId}
                    </p>
                  </div>

                  {/* Web Modules powered by this entity */}
                  <div>
                    <div className="mb-1.5 text-[11px] font-semibold text-[#59554E]">
                      Modul Web yang Mengonsumsi Entitas Ini:
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedTable.usedByViews.map((v) => (
                        <button
                          key={`${v.nav}-${v.label}`}
                          type="button"
                          onClick={() => onNavigate(v.nav)}
                          className="inline-flex items-center gap-1 rounded border border-[#D6D1C7] bg-white px-2.5 py-1 text-[11px] font-medium text-[#006BA2] transition hover:border-[#006BA2]"
                        >
                          {v.label}
                          <ExternalLink className="h-3 w-3" />
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Columns & Foreign Keys */}
                  <div>
                    <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold text-[#59554E]">
                      <span className="inline-flex items-center gap-1">
                        <KeyRound className="h-3.5 w-3.5 text-[#E3120B]" />
                        Kolom Utama & Kunci Relasi
                      </span>
                      <span className="font-mono-tabular">{selectedTable.totalColumnCount} kolom di schema.ts</span>
                    </div>
                    <div className="max-h-44 overflow-y-auto rounded border border-[#D6D1C7]/80 bg-white/75">
                      <table className="w-full text-left text-[11px]">
                        <thead className="border-b border-[#EDE9E0] bg-[#F4F1EA]/70 text-[10px] text-[#59554E]">
                          <tr>
                            <th className="px-2 py-1">Kolom</th>
                            <th className="px-2 py-1">Tipe</th>
                            <th className="px-2 py-1">Relasi</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#EDE9E0]/60">
                          {selectedTable.columns.map((c) => (
                            <tr key={c.name}>
                              <td className="font-mono-tabular px-2 py-1 font-medium text-[#121212]">
                                {c.key ? `[${c.key}] ` : ""}
                                {c.name}
                              </td>
                              <td className="font-mono-tabular px-2 py-1 text-[#59554E]">{c.type}</td>
                              <td className="px-2 py-1">
                                {c.fkTarget ? (
                                  <button
                                    type="button"
                                    onClick={() => jumpToTableInErd(c.fkTarget!.table)}
                                    className="font-mono-tabular text-[10px] font-semibold text-[#006BA2] hover:underline"
                                  >
                                    → {c.fkTarget.table}
                                  </button>
                                ) : (
                                  <span className="text-[10px] text-[#8B847A]">—</span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Neighbor Connections */}
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <div className="rounded border border-[#D6D1C7]/70 bg-[#F7F5F0]/60 p-2">
                      <div className="text-[10px] font-bold text-[#006BA2]">
                        Mereferensikan ({selectedOutgoing.length} Induk)
                      </div>
                      <div className="mt-1 flex max-h-28 flex-col gap-1 overflow-y-auto">
                        {selectedOutgoing.length === 0 ? (
                          <span className="text-[10px] text-[#59554E]">Entitas root mandiri</span>
                        ) : (
                          selectedOutgoing.map((r) => (
                            <button
                              key={r.id}
                              type="button"
                              onClick={() => jumpToTableInErd(r.toTable)}
                              className="font-mono-tabular text-left text-[10.5px] text-[#121212] hover:text-[#E3120B] hover:underline"
                            >
                              → {r.toTable} ({r.fromCol})
                            </button>
                          ))
                        )}
                      </div>
                    </div>

                    <div className="rounded border border-[#D6D1C7]/70 bg-[#F7F5F0]/60 p-2">
                      <div className="text-[10px] font-bold text-[#E3120B]">
                        Direferensikan Oleh ({selectedIncoming.length} Anak)
                      </div>
                      <div className="mt-1 flex max-h-28 flex-col gap-1 overflow-y-auto">
                        {selectedIncoming.length === 0 ? (
                          <span className="text-[10px] text-[#59554E]">Tabel daun (leaf output)</span>
                        ) : (
                          selectedIncoming.map((r) => (
                            <button
                              key={r.id}
                              type="button"
                              onClick={() => jumpToTableInErd(r.fromTable)}
                              className="font-mono-tabular text-left text-[10.5px] text-[#121212] hover:text-[#006BA2] hover:underline"
                            >
                              ← {r.fromTable} ({r.fromCol})
                            </button>
                          ))
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* LENS 2: END-TO-END WEB ARCHITECTURE & ANIMATED DATA LINEAGE PIPELINE  */}
      {/* ===================================================================== */}
      {lens === "pipeline" && (
        <div className="space-y-4">
          <div className="glass-bento p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-serif text-base font-bold text-[#121212]">
                  Aliran Relasi Web End-to-End (API Eksternal → PostgreSQL → 17 Mesin Analitik → 5 Hub UI)
                </h3>
                <p className="text-xs text-[#59554E]">
                  Klik salah satu modul untuk melacak seluruh sumber hulu (biru) dan konsumen hilir (merah) secara interaktif.
                </p>
              </div>
              <span className="font-mono-tabular text-xs font-semibold text-[#59554E]">
                {WEB_PIPELINE_NODES.length} Simpul · {WEB_PIPELINE_EDGES.length} Jalur Data
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-4">
              {(
                [
                  { id: "external", title: "1. Sumber Data & Feed Resmi", color: "#006BA2" },
                  { id: "storage", title: "2. Lapisan DB PostgreSQL", color: "#146C43" },
                  { id: "engine", title: "3. Mesin Ekonometrika & AI", color: "#B45309" },
                  { id: "ui", title: "4. Antarmuka & Output Keputusan", color: "#E3120B" },
                ] as const
              ).map((col) => {
                const nodes = WEB_PIPELINE_NODES.filter((n) => n.layer === col.id);
                return (
                  <div key={col.id} className="space-y-2.5 rounded-lg border border-[#D6D1C7]/80 bg-[#FAF8F4]/70 p-3">
                    <div
                      className="border-b pb-1.5 text-xs font-bold"
                      style={{ color: col.color, borderColor: `${col.color}40` }}
                    >
                      {col.title}
                    </div>
                    <div className="space-y-2.5">
                      {nodes.map((node) => {
                        const isSelf = activePipelineNodeId === node.id;
                        const isUp = pipelineConnections.upstream.has(node.id);
                        const isDown = pipelineConnections.downstream.has(node.id);
                        const isActiveOrLinked = isSelf || isUp || isDown;

                        return (
                          <div
                            key={node.id}
                            onClick={() => setActivePipelineNodeId(node.id)}
                            role="button"
                            tabIndex={0}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") setActivePipelineNodeId(node.id);
                            }}
                            className={`cursor-pointer rounded-md border bg-white p-2.5 transition-all ${
                              isSelf
                                ? "border-[#E3120B] ring-2 ring-[#E3120B]/25 shadow-sm"
                                : isUp
                                ? "border-[#006BA2] bg-[#EFF6FF]/60"
                                : isDown
                                ? "border-[#146C43] bg-[#ECFDF5]/60"
                                : "border-[#D6D1C7] opacity-55 hover:opacity-100"
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="text-xs font-bold text-[#121212]">{node.title}</div>
                              {isActiveOrLinked && (
                                <span
                                  className="font-mono-tabular shrink-0 text-[9.5px] font-bold"
                                  style={{ color: isSelf ? "#E3120B" : isUp ? "#006BA2" : "#146C43" }}
                                >
                                  {isSelf ? "FOKUS" : isUp ? "HULU" : "HILIR"}
                                </span>
                              )}
                            </div>
                            <p className="mt-1 text-[11px] text-[#59554E]">{node.subtitle}</p>
                            <div className="mt-2 flex flex-wrap items-center justify-between gap-1 border-t border-[#EDE9E0] pt-1.5">
                              <span className="font-mono-tabular text-[10px] text-[#59554E]">
                                {node.tables.slice(0, 2).join(" · ")}
                              </span>
                              {node.nav && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onNavigate(node.nav!);
                                  }}
                                  className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-[#006BA2] hover:underline"
                                >
                                  Buka <ExternalLink className="h-2.5 w-2.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Active Node Edge Breakdown */}
          <div className="glass-bento p-4">
            <h4 className="font-serif text-sm font-bold text-[#121212]">
              Jalur Relasi Aktif: {WEB_PIPELINE_NODES.find((n) => n.id === activePipelineNodeId)?.title}
            </h4>
            <div className="mt-2.5 grid grid-cols-1 gap-3 md:grid-cols-2">
              <div>
                <div className="mb-1.5 text-[11px] font-bold text-[#006BA2]">Masukan Data Dari Hulu:</div>
                <div className="space-y-1.5">
                  {WEB_PIPELINE_EDGES.filter((e) => e.to === activePipelineNodeId).map((e) => {
                    const src = WEB_PIPELINE_NODES.find((n) => n.id === e.from);
                    return (
                      <div key={`${e.from}-${e.to}`} className="flex items-center justify-between rounded border border-[#D6D1C7]/80 bg-white/80 px-2.5 py-1.5 text-xs">
                        <span className="font-medium text-[#121212]">{src?.title}</span>
                        <span className="font-mono-tabular text-[10.5px] text-[#006BA2]">{e.label}</span>
                      </div>
                    );
                  })}
                  {WEB_PIPELINE_EDGES.filter((e) => e.to === activePipelineNodeId).length === 0 && (
                    <div className="text-xs text-[#59554E]">Sumber eksternal tingkat akar (root ingestion).</div>
                  )}
                </div>
              </div>

              <div>
                <div className="mb-1.5 text-[11px] font-bold text-[#146C43]">Aliran Keluaran Ke Hilir:</div>
                <div className="space-y-1.5">
                  {WEB_PIPELINE_EDGES.filter((e) => e.from === activePipelineNodeId).map((e) => {
                    const dst = WEB_PIPELINE_NODES.find((n) => n.id === e.to);
                    return (
                      <div key={`${e.from}-${e.to}`} className="flex items-center justify-between rounded border border-[#D6D1C7]/80 bg-white/80 px-2.5 py-1.5 text-xs">
                        <span className="font-medium text-[#121212]">{dst?.title}</span>
                        <span className="font-mono-tabular text-[10.5px] text-[#146C43]">{e.label}</span>
                      </div>
                    );
                  })}
                  {WEB_PIPELINE_EDGES.filter((e) => e.from === activePipelineNodeId).length === 0 && (
                    <div className="text-xs text-[#59554E]">Titik akhir konsumsi keputusan eksekutif.</div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* LENS 3: BFS JOIN PATH FINDER + FULL 79-TABLE DIRECTORY MATRIX         */}
      {/* ===================================================================== */}
      {lens === "explorer" && (
        <div className="space-y-4">
          {/* Shortest Join Path Finder */}
          <div className="glass-bento p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-serif text-base font-bold text-[#121212]">
                  Pelacak Jalur Relasi Terpendek (BFS Join Path &amp; Generator SQL)
                </h3>
                <p className="text-xs text-[#59554E]">
                  Pilih dua tabel mana saja dari seluruh 79 tabel untuk melihat rantai relasi Foreign Key / Logis dan kueri SQL JOIN otomatis.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { a: "economic_sources", b: "ai_agent_runs", label: "Sumber API → Agen AI" },
                  { a: "economic_indicators", b: "financial_impact_runs", label: "Indikator → Dampak P&L" },
                  { a: "forecast_models", b: "forecast_recommendations", label: "Model P5 → Rekomendasi" },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setPathStart(preset.a);
                      setPathEnd(preset.b);
                    }}
                    className="rounded border border-[#D6D1C7] bg-white px-2.5 py-1 text-[11px] font-medium text-[#3F3D39] hover:border-[#E3120B]"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[#59554E]">Tabel Awal (Origin)</label>
                <select
                  value={pathStart}
                  onChange={(e) => setPathStart(e.target.value)}
                  className="font-mono-tabular w-full rounded-md border border-[#D6D1C7] bg-white px-3 py-2 text-xs text-[#121212]"
                >
                  {ERD_TABLES.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.id} ({t.titleId})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[#59554E]">Tabel Tujuan (Target)</label>
                <select
                  value={pathEnd}
                  onChange={(e) => setPathEnd(e.target.value)}
                  className="font-mono-tabular w-full rounded-md border border-[#D6D1C7] bg-white px-3 py-2 text-xs text-[#121212]"
                >
                  {ERD_TABLES.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.id} ({t.titleId})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Visual Step Chain */}
            <div className="rounded-lg border border-[#D6D1C7]/80 bg-[#FAF8F4]/70 p-3">
              {joinPath === null ? (
                <div className="text-xs text-[#B91C1C]">Tidak ditemukan jalur relasi langsung antara kedua tabel tersebut.</div>
              ) : joinPath.length === 0 ? (
                <div className="text-xs text-[#146C43]">Tabel awal dan tujuan sama ({pathStart}).</div>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => jumpToTableInErd(pathStart)}
                    className="font-mono-tabular rounded border border-[#121212] bg-white px-2.5 py-1 text-xs font-bold text-[#121212]"
                  >
                    {pathStart}
                  </button>
                  {joinPath.map((step, idx) => (
                    <div key={`${step.relation.id}-${idx}`} className="flex items-center gap-2">
                      <span className="font-mono-tabular inline-flex items-center gap-1 text-[10px] font-semibold text-[#006BA2]">
                        <ArrowRight className="h-3.5 w-3.5 text-[#E3120B]" />
                        [{step.relation.isLogical ? "LOGICAL" : step.relation.cardinality}]
                      </span>
                      <button
                        type="button"
                        onClick={() => jumpToTableInErd(step.toTable)}
                        className="font-mono-tabular rounded border border-[#006BA2]/50 bg-white px-2.5 py-1 text-xs font-bold text-[#006BA2] hover:border-[#E3120B]"
                      >
                        {step.toTable}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Auto-generated SQL JOIN */}
            <div className="relative rounded-lg border border-[#D6D1C7] bg-[#1B1917] p-3 text-[#F4F1EA]">
              <div className="mb-1.5 flex items-center justify-between text-[11px] text-[#B8B0A3]">
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <GitBranch className="h-3.5 w-3.5 text-[#E3120B]" />
                  Kueri SQL JOIN Otomatis ({joinPath ? `${joinPath.length} hop` : "—"})
                </span>
                <button
                  type="button"
                  onClick={handleCopySql}
                  className="inline-flex items-center gap-1 rounded border border-[#38332E] bg-[#262320] px-2 py-0.5 text-[10.5px] text-[#F4F1EA] hover:border-[#E3120B]"
                >
                  {copiedSql ? <Check className="h-3 w-3 text-[#4ADE80]" /> : <Copy className="h-3 w-3" />}
                  {copiedSql ? "Tersalin" : "Salin SQL"}
                </button>
              </div>
              <pre className="font-mono-tabular overflow-x-auto text-[11px] leading-relaxed text-[#E7E5E4]">
                {generatedSql}
              </pre>
            </div>
          </div>

          {/* Complete 79-Table Directory */}
          <div className="glass-bento p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-serif text-base font-bold text-[#121212]">
                Direktori Lengkap 79 Tabel PostgreSQL ({filteredMatrixTables.length} tampil)
              </h3>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[#59554E]" />
                  <input
                    type="text"
                    value={matrixSearch}
                    onChange={(e) => setMatrixSearch(e.target.value)}
                    placeholder="Cari tabel atau kolom..."
                    className="rounded-md border border-[#D6D1C7] bg-white py-1 pl-8 pr-3 text-xs text-[#121212] outline-none focus:border-[#E3120B]"
                  />
                </div>
                <select
                  value={matrixDomainFilter}
                  onChange={(e) => setMatrixDomainFilter(e.target.value)}
                  className="rounded-md border border-[#D6D1C7] bg-white px-2.5 py-1 text-xs text-[#121212]"
                >
                  <option value="ALL">Semua 8 Domain ({ERD_TABLES.length})</option>
                  {ERD_DOMAINS.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.shortLabel}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="max-h-[460px] overflow-auto rounded-md border border-[#D6D1C7]/80">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 z-10 border-b border-[#D6D1C7] bg-[#F4F1EA] text-[11px] font-bold text-[#3F3D39]">
                  <tr>
                    <th className="px-3 py-2">Tabel SQL</th>
                    <th className="px-3 py-2">Domain</th>
                    <th className="px-3 py-2">Deskripsi Fungsi</th>
                    <th className="px-3 py-2 text-right">Kolom</th>
                    <th className="px-3 py-2 text-right">Baris Live</th>
                    <th className="px-3 py-2 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDE9E0] bg-white/85">
                  {filteredMatrixTables.map((t) => {
                    const dom = domainMap.get(t.domain);
                    const rc = telemetry?.rowCountsByTable[t.id];
                    return (
                      <tr key={t.id} className="hover:bg-[#FAF8F4]">
                        <td className="font-mono-tabular px-3 py-2 font-bold text-[#121212]">
                          <span className="inline-flex items-center gap-1.5">
                            <Table2 className="h-3.5 w-3.5 shrink-0 text-[#59554E]" />
                            {t.id}
                          </span>
                        </td>
                        <td className="px-3 py-2">
                          <span className="text-[11px] font-semibold" style={{ color: dom?.color }}>
                            {dom?.shortLabel}
                          </span>
                        </td>
                        <td className="max-w-md px-3 py-2 text-[11px] text-[#4A4640]">{t.descriptionId}</td>
                        <td className="font-mono-tabular px-3 py-2 text-right text-[#121212]">{t.totalColumnCount}</td>
                        <td className="font-mono-tabular px-3 py-2 text-right font-semibold text-[#006BA2]">
                          {rc !== undefined ? formatNumber(rc, 0) : "—"}
                        </td>
                        <td className="px-3 py-2 text-right">
                          <button
                            type="button"
                            onClick={() => jumpToTableInErd(t.id)}
                            className="inline-flex items-center gap-1 rounded border border-[#D6D1C7] bg-white px-2 py-0.5 text-[11px] font-medium text-[#121212] hover:border-[#E3120B] hover:text-[#E3120B]"
                          >
                            <Maximize2 className="h-3 w-3" />
                            ERD
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
