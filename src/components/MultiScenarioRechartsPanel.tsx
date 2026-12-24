import { useMemo, useState } from "react";
import { Activity, BarChart3, Eye, EyeOff, Layers, TrendingUp } from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { MultiScenarioRechartsDataset } from "../engines/economicFormulaCalculator";

type RechartsMode = "line" | "area" | "bar";

interface MultiScenarioRechartsPanelProps {
  title: string;
  subtitle: string;
  dataset: MultiScenarioRechartsDataset;
  includeLive: boolean;
  onToggleIncludeLive: () => void;
}

interface CustomTooltipPayloadItem {
  name?: string;
  value?: number | string;
  color?: string;
  dataKey?: string;
  payload?: Record<string, any>;
}

function ScenarioTooltipContent({
  active,
  payload,
  label,
  mode,
  yAxisLabel,
  seriesMap,
}: {
  active?: boolean;
  payload?: CustomTooltipPayloadItem[];
  label?: string;
  mode: RechartsMode;
  yAxisLabel: string;
  seriesMap: Map<string, { primaryDisplay: string; color: string }>;
}) {
  if (!active || !payload || payload.length === 0) return null;

  if (mode === "bar") {
    const item = payload[0];
    const row = item?.payload;
    return (
      <div className="rounded-md border border-[#121212] bg-white px-3 py-2 text-xs shadow-md">
        <div className="font-serif font-bold text-[#121212]">{row?.name}</div>
        <div className="mt-1 flex items-center gap-2 font-mono-tabular text-[#3F3D39]">
          <span
            className="inline-block h-2.5 w-2.5 rounded-full"
            style={{ backgroundColor: row?.color ?? "#E3120B" }}
          />
          <span>Hasil Model:</span>
          <strong className="text-[#121212]">{row?.displayValue}</strong>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-md border border-[#121212] bg-white px-3 py-2 text-xs shadow-md min-w-[200px]">
      <div className="border-b border-[#EDE9E0] pb-1 font-mono-tabular font-bold text-[#121212]">
        Titik Uji: {label}
      </div>
      <div className="mt-1.5 space-y-1">
        {payload.map((entry) => {
          const meta = entry.dataKey ? seriesMap.get(String(entry.dataKey)) : undefined;
          return (
            <div
              key={String(entry.dataKey ?? entry.name)}
              className="flex items-center justify-between gap-3"
            >
              <span className="flex items-center gap-1.5 text-[#3F3D39]">
                <span
                  className="inline-block h-2 w-2 rounded-full shrink-0"
                  style={{ backgroundColor: entry.color ?? meta?.color ?? "#E3120B" }}
                />
                <span className="truncate max-w-[150px]">{entry.name}</span>
              </span>
              <span className="font-mono-tabular font-bold text-[#121212]">
                {typeof entry.value === "number" ? entry.value.toFixed(2) : entry.value}
              </span>
            </div>
          );
        })}
      </div>
      <div className="mt-1.5 border-t border-[#EDE9E0] pt-1 text-[10px] text-[#59554E]">
        Sumbu Y: {yAxisLabel}
      </div>
    </div>
  );
}

export function MultiScenarioRechartsPanel({
  title,
  subtitle,
  dataset,
  includeLive,
  onToggleIncludeLive,
}: MultiScenarioRechartsPanelProps) {
  const [chartMode, setChartMode] = useState<RechartsMode>("line");
  const [hiddenKeys, setHiddenKeys] = useState<string[]>([]);

  const visibleSeries = useMemo(
    () => dataset.series.filter((s) => !hiddenKeys.includes(s.key)),
    [dataset.series, hiddenKeys]
  );

  const visibleBars = useMemo(
    () => dataset.summaryBars.filter((b) => !hiddenKeys.includes(b.key)),
    [dataset.summaryBars, hiddenKeys]
  );

  const seriesMap = useMemo(() => {
    const map = new Map<string, { primaryDisplay: string; color: string }>();
    for (const s of dataset.series) {
      map.set(s.key, { primaryDisplay: s.primaryDisplay, color: s.color });
    }
    return map;
  }, [dataset.series]);

  const toggleSeriesVisibility = (key: string) => {
    setHiddenKeys((prev) => {
      if (prev.includes(key)) {
        return prev.filter((item) => item !== key);
      }
      // Keep at least one series visible
      if (dataset.series.length - prev.length <= 1) return prev;
      return [...prev, key];
    });
  };

  return (
    <section className="chart-panel px-4 py-3.5 space-y-3">
      {/* Header & Interactive Controls */}
      <div className="flex flex-wrap items-start justify-between gap-2.5 border-b border-[#EDE9E0] pb-2.5">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h4 className="font-serif text-[14px] font-bold leading-snug text-[#121212]">
              {title}
            </h4>
            <span className="rounded border border-[#D6D1C7] bg-[#FAF8F4] px-1.5 py-0.5 font-mono-tabular text-[10px] font-semibold text-[#59554E]">
              Recharts Interaktif
            </span>
          </div>
          <p className="mt-0.5 text-[11px] text-[#59554E]">{subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleIncludeLive}
            className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
              includeLive
                ? "bg-[#121212] text-white"
                : "border border-[#D6D1C7] bg-white text-[#3F3D39] hover:border-[#121212]"
            }`}
          >
            <Activity className="h-3 w-3" aria-hidden="true" />
            {includeLive ? "Simulasi Live: Aktif" : "Tambah Simulasi Live"}
          </button>

          <div className="inline-flex rounded border border-[#D6D1C7] bg-[#FAF8F4] p-0.5">
            <button
              type="button"
              onClick={() => setChartMode("line")}
              className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-semibold transition-colors ${
                chartMode === "line"
                  ? "bg-[#E3120B] text-white"
                  : "text-[#59554E] hover:text-[#121212]"
              }`}
            >
              <TrendingUp className="h-3 w-3" aria-hidden="true" />
              Garis
            </button>
            <button
              type="button"
              onClick={() => setChartMode("area")}
              className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-semibold transition-colors ${
                chartMode === "area"
                  ? "bg-[#E3120B] text-white"
                  : "text-[#59554E] hover:text-[#121212]"
              }`}
            >
              <Layers className="h-3 w-3" aria-hidden="true" />
              Area
            </button>
            <button
              type="button"
              onClick={() => setChartMode("bar")}
              className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-semibold transition-colors ${
                chartMode === "bar"
                  ? "bg-[#E3120B] text-white"
                  : "text-[#59554E] hover:text-[#121212]"
              }`}
            >
              <BarChart3 className="h-3 w-3" aria-hidden="true" />
              Batang
            </button>
          </div>
        </div>
      </div>

      {/* Interactive Scenario Visibility & Outcome Strip */}
      <div className="flex flex-wrap items-center gap-1.5">
        {dataset.series.map((s) => {
          const isHidden = hiddenKeys.includes(s.key);
          return (
            <button
              key={s.key}
              type="button"
              onClick={() => toggleSeriesVisibility(s.key)}
              className={`inline-flex items-center gap-1.5 rounded border px-2 py-1 text-[11px] transition-all ${
                isHidden
                  ? "border-[#E6E2DA] bg-[#FAF8F4] text-[#7B766D] opacity-60"
                  : "border-[#D6D1C7] bg-white text-[#121212] hover:border-[#121212]"
              }`}
            >
              <span
                className="inline-block h-2 w-2 rounded-full shrink-0"
                style={{ backgroundColor: s.color }}
              />
              <span className="font-semibold max-w-[160px] truncate">{s.name}</span>
              <span className="font-mono-tabular text-[#59554E]">
                ({s.primaryDisplay})
              </span>
              {isHidden ? (
                <EyeOff className="h-3 w-3 text-[#7B766D]" aria-hidden="true" />
              ) : (
                <Eye className="h-3 w-3 text-[#146C43]" aria-hidden="true" />
              )}
            </button>
          );
        })}
        {hiddenKeys.length > 0 && (
          <button
            type="button"
            onClick={() => setHiddenKeys([])}
            className="text-[11px] font-semibold text-[#006BA2] hover:underline px-1.5"
          >
            Tampilkan Semua
          </button>
        )}
      </div>

      {/* Recharts Interactive Canvas */}
      <div className="h-[280px] w-full min-w-0">
        <ResponsiveContainer width="100%" height="100%">
          {chartMode === "bar" ? (
            <BarChart
              data={visibleBars}
              margin={{ top: 12, right: 20, left: 10, bottom: 20 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#D6D1C7" vertical={false} />
              <XAxis
                dataKey="shortName"
                tick={{ fontSize: 11, fill: "#3F3D39" }}
                axisLine={{ stroke: "#C9C3B8" }}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 11, fill: "#59554E" }}
                axisLine={false}
                tickLine={false}
                width={56}
              />
              <ReferenceLine y={0} stroke="#121212" strokeDasharray="2 2" />
              <Tooltip
                cursor={{ fill: "rgba(214, 209, 199, 0.25)" }}
                content={
                  <ScenarioTooltipContent
                    mode="bar"
                    yAxisLabel={dataset.yAxisLabel}
                    seriesMap={seriesMap}
                  />
                }
              />
              <Bar dataKey="value" radius={[4, 4, 0, 0]} maxBarSize={56} animationDuration={480}>
                {visibleBars.map((entry) => (
                  <Cell key={entry.key} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          ) : chartMode === "area" ? (
            <AreaChart
              data={dataset.curveRows}
              margin={{ top: 10, right: 20, left: 10, bottom: 20 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#D6D1C7" />
              <XAxis
                dataKey="x"
                tick={{ fontSize: 10, fill: "#59554E" }}
                axisLine={{ stroke: "#C9C3B8" }}
                tickLine={false}
                label={{
                  value: dataset.xAxisLabel,
                  position: "insideBottom",
                  offset: -12,
                  fontSize: 10,
                  fill: "#59554E",
                }}
              />
              <YAxis
                tick={{ fontSize: 10, fill: "#59554E" }}
                axisLine={false}
                tickLine={false}
                width={54}
              />
              <Tooltip
                content={
                  <ScenarioTooltipContent
                    mode="area"
                    yAxisLabel={dataset.yAxisLabel}
                    seriesMap={seriesMap}
                  />
                }
              />
              <Legend wrapperStyle={{ fontSize: 11, paddingTop: 6 }} />
              {visibleSeries.map((s) => (
                <Area
                  key={s.key}
                  type="monotone"
                  dataKey={s.key}
                  name={s.name}
                  stroke={s.color}
                  fill={s.color}
                  fillOpacity={s.isLive ? 0.08 : 0.14}
                  strokeWidth={s.isLive ? 2.5 : 2}
                  strokeDasharray={s.isLive ? "5 4" : undefined}
                  activeDot={{ r: 5 }}
                  animationDuration={450}
                />
              ))}
            </AreaChart>
          ) : (
            <LineChart
              data={dataset.curveRows}
              margin={{ top: 10, right: 20, left: 10, bottom: 20 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#D6D1C7" />
              <XAxis
                dataKey="x"
                tick={{ fontSize: 10, fill: "#59554E" }}
                axisLine={{ stroke: "#C9C3B8" }}
                tickLine={false}
                label={{
                  value: dataset.xAxisLabel,
                  position: "insideBottom",
                  offset: -12,
                  fontSize: 10,
                  fill: "#59554E",
                }}
              />
              <YAxis
                tick={{ fontSize: 10, fill: "#59554E" }}
                axisLine={false}
                tickLine={false}
                width={54}
              />
              <Tooltip
                content={
                  <ScenarioTooltipContent
                    mode="line"
                    yAxisLabel={dataset.yAxisLabel}
                    seriesMap={seriesMap}
                  />
                }
              />
              <Legend wrapperStyle={{ fontSize: 11, paddingTop: 6 }} />
              {visibleSeries.map((s) => (
                <Line
                  key={s.key}
                  type="monotone"
                  dataKey={s.key}
                  name={s.name}
                  stroke={s.color}
                  strokeWidth={s.isLive ? 2.8 : 2.3}
                  strokeDasharray={s.isLive ? "6 4" : undefined}
                  dot={{ r: 3, strokeWidth: 1.5, fill: "#FFFFFF" }}
                  activeDot={{ r: 5 }}
                  animationDuration={450}
                />
              ))}
            </LineChart>
          )}
        </ResponsiveContainer>
      </div>
    </section>
  );
}
