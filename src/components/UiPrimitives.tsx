import React from "react";

interface KpiCardProps {
  title: string;
  value: string;
  deltaText?: string;
  deltaTone?: "positive" | "negative" | "neutral" | "warning";
  meta?: string[];
  sparkline?: Array<{ date: string; value: number }>;
  onClick?: () => void;
  active?: boolean;
}

function MiniSparkline({
  points,
  color,
}: {
  points: Array<{ date: string; value: number }>;
  color: string;
}) {
  if (points.length < 2) return null;
  const vals = points.map((p) => p.value);
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const span = max - min || 1;
  const width = 92;
  const height = 28;
  const coords = vals.map((v, i) => {
    const x = (i / (vals.length - 1)) * width;
    const y = height - ((v - min) / span) * (height - 4) - 2;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const areaCoords = `0,${height} ${coords.join(" ")} ${width},${height}`;

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className="shrink-0 overflow-visible"
      aria-hidden="true"
    >
      <polygon points={areaCoords} fill={color} fillOpacity="0.14" />
      <polyline
        points={coords.join(" ")}
        fill="none"
        stroke={color}
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function KpiCard({
  title,
  value,
  deltaText,
  deltaTone = "neutral",
  meta = [],
  sparkline,
  onClick,
  active = false,
}: KpiCardProps) {
  const toneClass =
    deltaTone === "positive"
      ? "border-[#0ECB81]/30 bg-[#0ECB81]/10 text-[#0ECB81]"
      : deltaTone === "negative"
      ? "border-[#F6465D]/35 bg-[#F6465D]/10 text-[#F6465D]"
      : deltaTone === "warning"
      ? "border-[#FCD535]/35 bg-[#FCD535]/10 text-[#FCD535]"
      : "border-[#2B3139] bg-[#2B3139]/60 text-[#EAECEF]";

  const sparkColor =
    deltaTone === "positive"
      ? "#0ECB81"
      : deltaTone === "negative"
      ? "#F6465D"
      : deltaTone === "warning"
      ? "#FCD535"
      : "#FCD535";

  const baseClass = `metric-card w-full text-left rounded-lg border transition-colors ${
    active
      ? "border-[#FCD535] bg-[#232931]"
      : "border-[#2B3139] hover:border-[#474D57]"
  }`;

  const isLongValue = value.length > 14;

  const content = (
    <>
      <div className="flex flex-wrap items-start justify-between gap-1.5">
        <span className="text-xs font-medium text-[#848E9C]">{title}</span>
        {deltaText && (
          <span
            className={`font-mono-tabular max-w-full rounded-[4px] border px-1.5 py-0.5 text-[10.5px] font-semibold leading-tight break-words ${toneClass}`}
          >
            {deltaText}
          </span>
        )}
      </div>
      <div className="mt-2.5 flex items-end justify-between gap-2">
        <div
          className={`${
            isLongValue ? "kpi-nominal" : "kpi-value"
          } font-mono-tabular min-w-0 font-bold tracking-tight text-white`}
        >
          {value}
        </div>
        {sparkline && sparkline.length >= 2 && (
          <MiniSparkline points={sparkline.slice(-14)} color={sparkColor} />
        )}
      </div>
      {meta.length > 0 && (
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-[#2B3139] pt-2 text-[11px] text-[#848E9C]">
          {meta.map((m, i) => (
            <React.Fragment key={i}>
              {i > 0 && <span aria-hidden="true" className="text-[#474D57]">·</span>}
              <span>{m}</span>
            </React.Fragment>
          ))}
        </div>
      )}
    </>
  );

  if (onClick) {
    return (
      <button type="button" onClick={onClick} aria-pressed={active} className={baseClass}>
        {content}
      </button>
    );
  }
  return <div className={baseClass}>{content}</div>;
}

export function SectionHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="section-heading mb-5 flex flex-wrap items-end justify-between gap-4 border-b border-[#2B3139] pb-4">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-white">{title}</h2>
        {subtitle && <p className="mt-1 text-sm text-[#929AA5]">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function LoadingSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="h-11 animate-pulse rounded-lg border border-[#2B3139] bg-[#1E2329]"
        />
      ))}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="rounded-xl border border-[#2B3139] bg-[#1E2329] px-6 py-10 text-center">
      <h3 className="text-sm font-semibold text-white">{title}</h3>
      <p className="mx-auto mt-1.5 max-w-md text-xs text-[#929AA5]">{description}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="btn-binance-primary mt-4"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="rounded-lg border border-[#F6465D]/45 bg-[#1E2329] px-5 py-4 text-xs text-[#FFBBC4]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span>{message}</span>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="rounded-md border border-[#F6465D]/50 px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#F6465D]/20 whitespace-nowrap"
          >
            Coba Lagi
          </button>
        )}
      </div>
    </div>
  );
}
