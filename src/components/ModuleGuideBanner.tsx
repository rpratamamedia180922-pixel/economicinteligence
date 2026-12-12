import { KeyboardEvent, useRef, useState } from "react";
import { ArrowRight, ChevronDown, ChevronUp, Compass, Layers, Sparkles } from "lucide-react";
import { getHubById, UnifiedHubDescriptor } from "../lib/moduleCatalog";
import { NavSectionId } from "../store/useAppStore";

interface ModuleGuideBannerProps {
  hub: UnifiedHubDescriptor;
  activeSubTab: NavSectionId;
  language: "id" | "en";
  onSelectSubTab: (subTab: NavSectionId) => void;
  onNavigateHub: (hubId: NavSectionId) => void;
}

export function ModuleGuideBanner({
  hub,
  activeSubTab,
  language,
  onSelectSubTab,
  onNavigateHub,
}: ModuleGuideBannerProps) {
  const isEn = language === "en";
  const [expanded, setExpanded] = useState(false);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const activeSub =
    hub.subModules.find((s) => s.id === activeSubTab) ?? hub.subModules[0];
  const hasMultipleTabs = hub.subModules.length > 1;

  const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const count = hub.subModules.length;
    if (count <= 1) return;
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight") nextIndex = (index + 1) % count;
    else if (event.key === "ArrowLeft") nextIndex = (index - 1 + count) % count;
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = count - 1;

    if (nextIndex !== null) {
      event.preventDefault();
      const targetTab = tabRefs.current[nextIndex];
      targetTab?.focus();
      targetTab?.scrollIntoView({ block: "nearest", inline: "nearest" });
      onSelectSubTab(hub.subModules[nextIndex].id);
    }
  };

  return (
    <section
      className="guide-banner mb-5 space-y-3"
      aria-label={isEn ? "Module guidance and navigation" : "Panduan modul dan sub-modul"}
    >
      {/* Top Row: Stage badge, concise persuasive tagline, flow jump & expand toggle */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="font-mono-tabular inline-flex items-center gap-1.5 rounded-[4px] border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider"
              style={{
                borderColor: `${hub.accentHex}55`,
                backgroundColor: `${hub.accentHex}18`,
                color: hub.accentHex,
              }}
            >
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: hub.accentHex }}
                aria-hidden="true"
              />
              {isEn ? hub.groupEn : hub.groupId}
            </span>
            {hub.mergedCountNoteId && (
              <span className="inline-flex items-center gap-1 rounded-[4px] border border-[#0ECB81]/35 bg-[#0ECB81]/10 px-2 py-0.5 text-[10px] font-semibold text-[#0ECB81]">
                <Layers className="h-3 w-3" aria-hidden="true" />
                {isEn ? hub.mergedCountNoteEn : hub.mergedCountNoteId}
              </span>
            )}
          </div>

          <p className="mt-2 text-xs leading-relaxed text-[#EAECEF]">
            <strong className="font-semibold text-white">
              {isEn ? activeSub?.labelEn : activeSub?.labelId}:{" "}
            </strong>
            <span className="text-[#929AA5]">
              {isEn ? activeSub?.taglineEn : activeSub?.taglineId}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {hub.id !== "logical_flow" && (
            <button
              type="button"
              onClick={() => onNavigateHub("logical_flow")}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#2B3139] bg-[#0B0E11] px-2.5 py-1.5 text-[11px] font-semibold text-[#EAECEF] transition-colors hover:border-[#FCD535] hover:text-[#FCD535]"
            >
              <Compass className="h-3.5 w-3.5 text-[#FCD535]" aria-hidden="true" />
              <span>{isEn ? "System Flow" : "Peta Alur"}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            aria-expanded={expanded}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#2B3139] bg-[#2B3139]/70 px-2.5 py-1.5 text-[11px] font-semibold text-[#EAECEF] transition-colors hover:border-[#FCD535] hover:text-white"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#FCD535]" aria-hidden="true" />
            <span>{expanded ? (isEn ? "Hide Brief" : "Tutup Info") : (isEn ? "Why This Module" : "Penjelasan Modul")}</span>
            {expanded ? (
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Expandable Flowing Persuasive Explanation & Upstream/Downstream Links */}
      {expanded && (
        <div className="grid grid-cols-1 gap-3 border-t border-[#2B3139] pt-3 lg:grid-cols-12">
          <div className="space-y-1.5 lg:col-span-7">
            <p className="text-xs leading-relaxed text-[#EAECEF]">
              {isEn ? hub.persuasiveStoryEn : hub.persuasiveStoryId}
            </p>
            <p className="text-xs font-semibold text-[#0ECB81]">
              {isEn ? "Decision impact: " : "Nilai tambah keputusan: "}
              {isEn ? hub.businessValueEn : hub.businessValueId}
            </p>
          </div>
          <div className="flex flex-col justify-center gap-2 rounded-lg border border-[#2B3139] bg-[#0B0E11] p-3 text-[11px] lg:col-span-5">
            {hub.inputsFrom.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[#848E9C]">{isEn ? "Inputs from:" : "Data masuk dari:"}</span>
                {hub.inputsFrom.map((srcId) => {
                  const src = getHubById(srcId);
                  return (
                    <button
                      key={srcId}
                      type="button"
                      onClick={() => onNavigateHub(srcId)}
                      className="rounded-[4px] border border-[#2B3139] bg-[#1E2329] px-2 py-0.5 text-[11px] font-medium text-[#EAECEF] hover:border-[#FCD535] hover:text-white"
                    >
                      {isEn ? src.titleEn : src.titleId}
                    </button>
                  );
                })}
              </div>
            )}
            {hub.outputsTo.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[#848E9C]">{isEn ? "Flows next to:" : "Lanjut mengalir ke:"}</span>
                {hub.outputsTo.map((dstId) => {
                  const dst = getHubById(dstId);
                  return (
                    <button
                      key={dstId}
                      type="button"
                      onClick={() => onNavigateHub(dstId)}
                      className="inline-flex items-center gap-1 rounded-[4px] border border-[#FCD535]/40 bg-[#FCD535]/10 px-2 py-0.5 text-[11px] font-semibold text-[#FCD535] hover:bg-[#FCD535] hover:text-[#181A20]"
                    >
                      <span>{isEn ? dst.titleEn : dst.titleId}</span>
                      <ArrowRight className="h-3 w-3" aria-hidden="true" />
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Single-Row Scrollable Accessible Sub-Module Tabs */}
      {hasMultipleTabs && (
        <div className="hub-tablist-wrap">
          <div
            role="tablist"
            aria-label={isEn ? `${hub.titleEn} sub-modules` : `Sub-modul ${hub.titleId}`}
            className="hub-tablist"
          >
            {hub.subModules.map((sub, idx) => {
              const selected = sub.id === activeSubTab;
              return (
                <button
                  key={sub.id}
                  ref={(el) => {
                    tabRefs.current[idx] = el;
                  }}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  tabIndex={selected ? 0 : -1}
                  onClick={(e) => {
                    onSelectSubTab(sub.id);
                    e.currentTarget.scrollIntoView({ block: "nearest", inline: "nearest" });
                  }}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                  className="hub-tab"
                >
                  <span>{isEn ? sub.labelEn : sub.labelId}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
