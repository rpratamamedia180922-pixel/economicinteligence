import { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  ArrowRight,
  BookOpen,
  Building2,
  Columns2,
  Globe2,
  Languages,
  RefreshCw,
  Search,
  Sparkles,
  TrendingUp,
  X,
} from "lucide-react";
import { MACRO_HUB_REGISTRY } from "../lib/macroHubRegistry";
import { IndicatorSummary, NavSectionId } from "../store/useAppStore";
import { HUB_DEFINITIONS } from "./HubNavigation";

interface PaletteItem {
  id: string;
  group: "Aksi Cepat" | "Workspace" | "15 Hub Makro" | "Indikator";
  title: string;
  subtitle: string;
  keywords: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
  onSelect: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  indicators: IndicatorSummary[];
  language: "id" | "en";
  onNavigate: (nav: NavSectionId) => void;
  onSelectIndicator: (code: string) => void;
  onToggleLanguage: () => void;
  onSyncLive: () => void;
  onToggleSplitScreen?: () => void;
  splitScreenMode?: boolean;
}

export function CommandPalette({
  open,
  onClose,
  indicators,
  language,
  onNavigate,
  onSelectIndicator,
  onToggleLanguage,
  onSyncLive,
  onToggleSplitScreen,
  splitScreenMode,
}: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  const items = useMemo<PaletteItem[]>(() => {
    const quick: PaletteItem[] = [
      {
        id: "action-sync-live",
        group: "Aksi Cepat",
        title: language === "en" ? "Sync Live APIs (World Bank + ECB FX)" : "Sinkronisasi Live API (World Bank + Kurs ECB)",
        subtitle: language === "en" ? "Refresh real-time official indicators & 180D FX history" : "Segarkan indikator resmi & riwayat kurs 180 hari",
        keywords: "sync refresh live api world bank ecb frankfurter kurs update",
        icon: RefreshCw,
        badge: "LIVE",
        onSelect: () => {
          onSyncLive();
          onClose();
        },
      },
      {
        id: "action-world-map",
        group: "Aksi Cepat",
        title: language === "en" ? "Open Global Macro World Map" : "Buka Peta Dunia Makroekonomi",
        subtitle: language === "en" ? "Interactive choropleth map: GDP, CPI, Debt, Unemployment" : "Peta koroplet interaktif: PDB, Inflasi, Utang, Pengangguran",
        keywords: "map peta dunia global world gdp cpi debt choropleth",
        icon: Globe2,
        badge: "NEW",
        onSelect: () => {
          onNavigate("executive_overview");
          onClose();
          setTimeout(() => {
            document.getElementById("world-macro-map-section")?.scrollIntoView({ behavior: "smooth", block: "start" });
          }, 120);
        },
      },
      {
        id: "action-erd-map",
        group: "Aksi Cepat",
        title: language === "en" ? "Open Animated ERD & Relation Map (79 Tables)" : "Buka Peta ERD & Relasi Arsitektur (79 Tabel)",
        subtitle: language === "en" ? "Interactive database schema, FKs & end-to-end web data flow" : "Diagram animasi skema database, FK & aliran data web",
        keywords: "erd diagram relasi database schema postgresql fk table arsitektur",
        icon: Activity,
        badge: "ERD",
        onSelect: () => {
          onNavigate("erd_architecture");
          onClose();
        },
      },
      {
        id: "action-economic-theories",
        group: "Aksi Cepat",
        title: language === "en" ? "Open 2,000 Economic Theories Learning Hub" : "Buka Hub Modul Pembelajaran 2.000 Teori Ekonomi",
        subtitle: language === "en" ? "Interactive animated charts, formulas, live data & academic citations" : "Simulasi grafik animasi interaktif, rumus, data empiris & referensi",
        keywords: "teori ekonomi belajar learning 2000 jel keynes solow is-lm phillips capm nash kurva referensi",
        icon: BookOpen,
        badge: "2000",
        onSelect: () => {
          onNavigate("economic_theories");
          onClose();
        },
      },
      {
        id: "action-corporate-stress",
        group: "Aksi Cepat",
        title: language === "en" ? "Corporate P&L Stress & Sector Vulnerability Matrix" : "Kokpit Stres Laba Rugi Korporasi & Matriks Sektor",
        subtitle: language === "en" ? "Simulate USD/IDR & BI Rate impact on EBITDA, cashflow & 6 Indonesian sectors" : "Simulasi dampak kurs & BI Rate ke EBITDA perusahaan + Bank/Tambang/Konsumer/Properti",
        keywords: "korporasi perusahaan laba rugi ebitda cashflow stres sektor bank tambang konsumer properti",
        icon: Building2,
        badge: "FINANCE",
        onSelect: () => {
          onNavigate("financial_impact");
          onClose();
        },
      },
      ...(onToggleSplitScreen
        ? [
            {
              id: "action-split-screen",
              group: "Aksi Cepat" as const,
              title: splitScreenMode
                ? language === "en" ? "Close Split-Screen Dual Panel" : "Tutup Mode Layar Terbelah (Split-Screen)"
                : language === "en" ? "Enable Split-Screen Dual Panel Workspace" : "Aktifkan Layar Terbelah (Dua Panel Bersamaan)",
              subtitle: language === "en" ? "Compare two analytics views side-by-side simultaneously" : "Bandingkan dua modul analisis makroekonomi secara berdampingan",
              keywords: "split screen layar terbelah dua panel bandingkan side by side dual",
              icon: Columns2,
              badge: splitScreenMode ? "ON" : "SPLIT",
              onSelect: () => {
                onToggleSplitScreen();
                onClose();
              },
            },
          ]
        : []),
      {
        id: "action-lang",
        group: "Aksi Cepat",
        title: language === "en" ? "Switch Language to Bahasa Indonesia" : "Ganti Bahasa ke English",
        subtitle: language === "en" ? "Toggle interface copy between EN and ID" : "Ubah tampilan antarmuka ID / EN",
        keywords: "language bahasa indonesia english id en toggle",
        icon: Languages,
        onSelect: () => {
          onToggleLanguage();
          onClose();
        },
      },
    ];

    const workspaceItems: PaletteItem[] = [];
    for (const hub of HUB_DEFINITIONS) {
      for (const tab of hub.tabs) {
        workspaceItems.push({
          id: `nav-${tab.id}`,
          group: "Workspace",
          title: language === "en" ? tab.labelEn : tab.labelId,
          subtitle: language === "en" ? hub.labelEn : hub.labelId,
          keywords: `${tab.id} ${tab.labelId} ${tab.labelEn} ${hub.labelId} ${hub.labelEn}`,
          icon: hub.icon,
          onSelect: () => {
            onNavigate(tab.id);
            onClose();
          },
        });
      }
    }

    const hub15Items: PaletteItem[] = MACRO_HUB_REGISTRY.map((h) => ({
      id: `hub15-${h.id}`,
      group: "15 Hub Makro",
      title: `${h.code} — ${h.shortLabel}`,
      subtitle: h.descriptionId.slice(0, 78) + (h.descriptionId.length > 78 ? "…" : ""),
      keywords: `${h.code} ${h.titleId} ${h.titleEn} ${h.shortLabel} ${h.primaryIndicatorCodes.join(" ")}`,
      icon: Sparkles,
      badge: h.code,
      onSelect: () => {
        onNavigate("hub_15_explorer");
        onClose();
      },
    }));

    const indItems: PaletteItem[] = indicators.map((ind) => ({
      id: `ind-${ind.code}`,
      group: "Indikator",
      title: `${ind.code} — ${ind.name}`,
      subtitle: `${ind.countryCode} · ${ind.category.replace(/_/g, " ")} · ${ind.latestValue !== null ? `${ind.latestValue} ${ind.unit}` : "—"}`,
      keywords: `${ind.code} ${ind.name} ${ind.nameEn} ${ind.category} ${ind.countryCode} ${ind.sourceCode}`,
      icon: TrendingUp,
      badge: ind.countryCode,
      onSelect: () => {
        onSelectIndicator(ind.code);
        onClose();
      },
    }));

    return [...quick, ...workspaceItems, ...hub15Items, ...indItems];
  }, [indicators, language, onNavigate, onSelectIndicator, onToggleLanguage, onSyncLive, onClose]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return [
        ...items.filter((i) => i.group === "Aksi Cepat"),
        ...items.filter((i) => i.group === "Workspace").slice(0, 8),
        ...items.filter((i) => i.group === "Indikator").slice(0, 6),
      ];
    }
    const tokens = q.split(/\s+/).filter(Boolean);
    return items
      .filter((item) => {
        const hay = `${item.title} ${item.subtitle} ${item.keywords}`.toLowerCase();
        return tokens.every((t) => hay.includes(t));
      })
      .slice(0, 24);
  }, [items, query]);

  useEffect(() => {
    if (!open) {
      setQuery("");
      setActiveIdx(0);
      return;
    }
    const timer = setTimeout(() => inputRef.current?.focus(), 20);
    return () => clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIdx((i) => Math.min(filtered.length - 1, i + 1));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIdx((i) => Math.max(0, i - 1));
      } else if (e.key === "Enter" && filtered[activeIdx]) {
        e.preventDefault();
        filtered[activeIdx].onSelect();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, filtered, activeIdx, onClose]);

  useEffect(() => {
    const el = listRef.current?.querySelector<HTMLElement>(`[data-idx="${activeIdx}"]`);
    el?.scrollIntoView({ block: "nearest" });
  }, [activeIdx]);

  if (!open) return null;

  const grouped = new Map<PaletteItem["group"], Array<{ item: PaletteItem; idx: number }>>();
  filtered.forEach((item, idx) => {
    const arr = grouped.get(item.group) ?? [];
    arr.push({ item, idx });
    grouped.set(item.group, arr);
  });

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Command Palette"
      className="anim-backdrop-in fixed inset-0 z-50 flex items-start justify-center bg-[#121212]/48 px-4 pt-[10vh] backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="anim-modal-in glass-bento flex w-full max-w-2xl flex-col overflow-hidden bg-white/95 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-[#D6D1C7] px-4 py-3">
          <Search className="h-4 w-4 shrink-0 text-[#E3120B]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              language === "en"
                ? "Jump to any workspace, 15 hubs, 51 indicators, or quick action..."
                : "Lompat ke workspace, 15 hub, 51 indikator, atau aksi cepat..."
            }
            className="flex-1 bg-transparent text-sm text-[#121212] placeholder-[#7B766D] outline-none"
          />
          <kbd className="font-mono-tabular hidden rounded border border-[#D6D1C7] bg-[#F4F1EA] px-1.5 py-0.5 text-[10px] text-[#59554E] sm:inline">
            ESC
          </kbd>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup command palette"
            className="rounded p-1 text-[#59554E] hover:bg-[#F4F1EA] hover:text-[#121212]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div ref={listRef} className="max-h-[60vh] overflow-y-auto p-2">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#59554E]">
              <Activity className="mx-auto mb-2 h-5 w-5 text-[#9E978A]" />
              Tidak ditemukan hasil untuk &ldquo;{query}&rdquo;.
            </div>
          ) : (
            Array.from(grouped.entries()).map(([group, entries]) => (
              <div key={group} className="mb-2 last:mb-0">
                <div className="px-2.5 py-1 text-[10px] font-bold tracking-[0.06em] text-[#E3120B] uppercase">
                  {group}
                </div>
                <div className="space-y-0.5">
                  {entries.map(({ item, idx }) => {
                    const Icon = item.icon;
                    const active = idx === activeIdx;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        data-idx={idx}
                        onMouseEnter={() => setActiveIdx(idx)}
                        onClick={item.onSelect}
                        className={`flex w-full items-center justify-between gap-3 rounded-md px-2.5 py-2 text-left transition-colors ${
                          active
                            ? "bg-gradient-to-r from-[#E3120B]/12 to-[#E3120B]/4 text-[#121212]"
                            : "text-[#3F3D39] hover:bg-[#F7F5F0]"
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span
                            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md border ${
                              active
                                ? "border-[#E3120B]/35 bg-white text-[#E3120B]"
                                : "border-[#D6D1C7] bg-[#F7F5F0] text-[#59554E]"
                            }`}
                          >
                            <Icon className="h-3.5 w-3.5" />
                          </span>
                          <div className="min-w-0">
                            <div className="truncate text-xs font-semibold text-[#121212]">
                              {item.title}
                            </div>
                            <div className="truncate text-[11px] text-[#59554E]">
                              {item.subtitle}
                            </div>
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          {item.badge && (
                            <span className="font-mono-tabular rounded border border-[#D6D1C7] bg-[#F4F1EA] px-1.5 py-0.5 text-[9px] font-bold text-[#59554E]">
                              {item.badge}
                            </span>
                          )}
                          <ArrowRight
                            className={`h-3.5 w-3.5 transition-transform ${
                              active ? "translate-x-0.5 text-[#E3120B]" : "text-[#9E978A]"
                            }`}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>

        <div className="flex items-center justify-between border-t border-[#E6E2DA] bg-[#F7F5F0]/80 px-4 py-2 text-[10px] text-[#59554E]">
          <span>↑↓ Navigasi · Enter Pilih · Esc Tutup</span>
          <span className="font-mono-tabular">Ctrl+K / Cmd+K</span>
        </div>
      </div>
    </div>
  );
}
