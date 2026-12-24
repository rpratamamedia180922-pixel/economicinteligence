import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, BellRing, CheckCircle2, Plus, Trash2 } from "lucide-react";
import { useAppStore } from "../store/useAppStore";
import { formatNumber } from "../lib/formatters";

type RuleOp = ">" | ">=" | "<" | "<=";
type RuleSeverity = "critical" | "high" | "warning";

export interface CustomAlertRule {
  id: string;
  indicatorCode: string;
  operator: RuleOp;
  threshold: number;
  severity: RuleSeverity;
  note: string;
  enabled: boolean;
}

const STORAGE_KEY = "ei_custom_alert_rules_v1";

const DEFAULT_RULES: CustomAlertRule[] = [
  {
    id: "rule-fx-stress",
    indicatorCode: "FX_USD_IDR",
    operator: ">",
    threshold: 16200,
    severity: "high",
    note: "Batas waspada tekanan imported inflation & stabilitas Rupiah",
    enabled: true,
  },
  {
    id: "rule-cpi-upper",
    indicatorCode: "IDN_CPI_YOY",
    operator: ">",
    threshold: 3.5,
    severity: "critical",
    note: "Melewati batas atas sasaran inflasi Bank Indonesia (2.5% ± 1%)",
    enabled: true,
  },
  {
    id: "rule-brent-shock",
    indicatorCode: "CMDTY_BRENT",
    operator: ">=",
    threshold: 85,
    severity: "warning",
    note: "Tekanan tambahan belanja subsidi energi APBN",
    enabled: true,
  },
];

function evaluateRule(value: number | null, op: RuleOp, threshold: number): boolean {
  if (value === null || !Number.isFinite(value)) return false;
  if (op === ">") return value > threshold;
  if (op === ">=") return value >= threshold;
  if (op === "<") return value < threshold;
  return value <= threshold;
}

export function CustomAlertRuleBuilder() {
  const indicators = useAppStore((s) => s.indicators);
  const [rules, setRules] = useState<CustomAlertRule[]>(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return DEFAULT_RULES;
  });

  const [indicatorCode, setIndicatorCode] = useState("FX_USD_IDR");
  const [operator, setOperator] = useState<RuleOp>(">");
  const [thresholdStr, setThresholdStr] = useState("16250");
  const [severity, setSeverity] = useState<RuleSeverity>("high");
  const [note, setNote] = useState("");

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(rules));
    } catch {}
  }, [rules]);

  const indicatorMap = useMemo(
    () => new Map(indicators.map((i) => [i.code, i])),
    [indicators]
  );

  const selectedInd = indicatorMap.get(indicatorCode);

  useEffect(() => {
    if (selectedInd?.latestValue !== null && selectedInd?.latestValue !== undefined) {
      const suggested =
        selectedInd.latestValue > 100
          ? Math.round(selectedInd.latestValue * 1.03)
          : Number((selectedInd.latestValue * 1.1).toFixed(2));
      setThresholdStr(String(suggested));
    }
  }, [indicatorCode]);

  const evaluated = useMemo(
    () =>
      rules.map((r) => {
        const ind = indicatorMap.get(r.indicatorCode);
        const currentValue = ind?.latestValue ?? null;
        const triggered = r.enabled && evaluateRule(currentValue, r.operator, r.threshold);
        return { rule: r, ind, currentValue, triggered };
      }),
    [rules, indicatorMap]
  );

  const triggeredCount = evaluated.filter((e) => e.triggered).length;

  const handleAddRule = (e: React.FormEvent) => {
    e.preventDefault();
    const threshold = Number(thresholdStr);
    if (!indicatorCode || !Number.isFinite(threshold)) return;
    const newRule: CustomAlertRule = {
      id: `rule-${Date.now()}`,
      indicatorCode,
      operator,
      threshold,
      severity,
      note: note.trim() || `Ambang batas kustom untuk ${indicatorCode}`,
      enabled: true,
    };
    setRules((prev) => [newRule, ...prev]);
    setNote("");
  };

  return (
    <div className="glass-bento p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D6D1C7] pb-3">
        <div>
          <div className="flex items-center gap-2">
            <BellRing className="h-4 w-4 text-[#E3120B]" />
            <h3 className="font-serif text-base font-bold text-[#121212]">
              Builder Aturan Peringatan Dini Ambang Batas Kustom
            </h3>
          </div>
          <p className="mt-0.5 text-xs text-[#59554E]">
            Tetapkan ambang batas alarm pribadi untuk indikator apa pun; dievaluasi langsung terhadap observasi terbaru dan tersimpan otomatis di browser Anda.
          </p>
        </div>

        <div className="font-mono-tabular flex items-center gap-2 text-xs font-bold">
          <span
            className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1 ${
              triggeredCount > 0
                ? "border-[#E3120B]/40 bg-[#FEF2F2] text-[#B91C1C]"
                : "border-[#146C43]/35 bg-[#ECFDF5] text-[#146C43]"
            }`}
          >
            {triggeredCount > 0 ? <AlertTriangle className="h-3.5 w-3.5" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
            {triggeredCount} / {rules.filter((r) => r.enabled).length} Terpicu Saat Ini
          </span>
        </div>
      </div>

      {/* Rule Creation Form */}
      <form onSubmit={handleAddRule} className="grid grid-cols-1 gap-2.5 rounded-lg border border-[#D6D1C7]/80 bg-[#F4F1EA]/70 p-3 md:grid-cols-12">
        <div className="md:col-span-4">
          <label className="mb-1 block text-[10px] font-semibold text-[#59554E]">Indikator Makro</label>
          <select
            value={indicatorCode}
            onChange={(e) => setIndicatorCode(e.target.value)}
            className="w-full rounded border border-[#C9C3B8] bg-white px-2.5 py-1.5 text-xs text-[#121212]"
          >
            {indicators.map((ind) => (
              <option key={ind.code} value={ind.code}>
                {ind.code} — {ind.name} ({ind.latestValue !== null ? formatNumber(ind.latestValue) : "—"} {ind.unit})
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-1">
          <label className="mb-1 block text-[10px] font-semibold text-[#59554E]">Kondisi</label>
          <select
            value={operator}
            onChange={(e) => setOperator(e.target.value as RuleOp)}
            className="font-mono-tabular w-full rounded border border-[#C9C3B8] bg-white px-2 py-1.5 text-xs font-bold text-[#121212]"
          >
            <option value=">">&gt;</option>
            <option value=">=">&ge;</option>
            <option value="<">&lt;</option>
            <option value="<=">&le;</option>
          </select>
        </div>

        <div className="md:col-span-2">
          <label className="mb-1 block text-[10px] font-semibold text-[#59554E]">Ambang Batas</label>
          <input
            type="number"
            step="any"
            value={thresholdStr}
            onChange={(e) => setThresholdStr(e.target.value)}
            className="font-mono-tabular w-full rounded border border-[#C9C3B8] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#121212]"
            required
          />
        </div>

        <div className="md:col-span-2">
          <label className="mb-1 block text-[10px] font-semibold text-[#59554E]">Tingkat Risiko</label>
          <select
            value={severity}
            onChange={(e) => setSeverity(e.target.value as RuleSeverity)}
            className="w-full rounded border border-[#C9C3B8] bg-white px-2 py-1.5 text-xs text-[#121212]"
          >
            <option value="critical">CRITICAL</option>
            <option value="high">HIGH</option>
            <option value="warning">WARNING</option>
          </select>
        </div>

        <div className="md:col-span-3 flex items-end gap-2">
          <div className="flex-1">
            <label className="mb-1 block text-[10px] font-semibold text-[#59554E]">Catatan Alarm (Opsional)</label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Mis. Eskalasi RDG / APBN"
              className="w-full rounded border border-[#C9C3B8] bg-white px-2.5 py-1.5 text-xs text-[#121212]"
            />
          </div>
          <button
            type="submit"
            className="btn-red-gradient inline-flex items-center gap-1 rounded px-3 py-1.5 text-xs font-semibold whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" /> Tambah
          </button>
        </div>
      </form>

      {/* Active Rules List */}
      <div className="space-y-2">
        {evaluated.map(({ rule, ind, currentValue, triggered }) => (
          <div
            key={rule.id}
            className={`flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3 transition-all ${
              triggered
                ? "border-[#E3120B]/55 bg-[#FEF2F2]/75"
                : rule.enabled
                ? "border-[#D6D1C7] bg-white/75"
                : "border-[#D6D1C7]/60 bg-[#F4F1EA]/50 opacity-65"
            }`}
          >
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span
                  className={`font-mono-tabular font-bold uppercase ${
                    triggered ? "text-[#B91C1C]" : "text-[#146C43]"
                  }`}
                >
                  {triggered ? "TERPICU" : rule.enabled ? "AMAN" : "NONAKTIF"}
                </span>
                <span className="text-[#59554E]">·</span>
                <span className="font-mono-tabular font-bold text-[#121212]">
                  {rule.indicatorCode} {rule.operator} {formatNumber(rule.threshold, rule.threshold > 100 ? 0 : 2)}
                </span>
                <span className="text-[#59554E]">·</span>
                <span className="font-mono-tabular text-[11px] uppercase text-[#59554E]">{rule.severity}</span>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-[#59554E]">
                <span className="font-medium text-[#121212]">{ind?.name ?? rule.indicatorCode}</span>
                <span>—</span>
                <span>
                  Aktual:{" "}
                  <strong className="font-mono-tabular text-[#121212]">
                    {currentValue !== null ? `${formatNumber(currentValue)} ${ind?.unit ?? ""}` : "—"}
                  </strong>
                </span>
                <span>·</span>
                <span className="truncate">{rule.note}</span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setRules((prev) =>
                    prev.map((item) => (item.id === rule.id ? { ...item, enabled: !item.enabled } : item))
                  )
                }
                className="rounded border border-[#D6D1C7] bg-white px-2.5 py-1 text-[11px] font-medium text-[#121212] hover:border-[#006BA2]"
              >
                {rule.enabled ? "Nonaktifkan" : "Aktifkan"}
              </button>
              <button
                type="button"
                onClick={() => setRules((prev) => prev.filter((item) => item.id !== rule.id))}
                aria-label="Hapus aturan"
                className="rounded border border-[#D6D1C7] bg-white p-1.5 text-[#59554E] hover:border-[#E3120B] hover:text-[#E3120B]"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
