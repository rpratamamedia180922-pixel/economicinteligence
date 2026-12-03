import React from "react";

interface KpiCardProps {
  title: string;
  value: string;
  deltaText?: string;
  deltaTone?: "positive" | "negative" | "neutral" | "warning";
  meta?: string[];
  onClick?: () => void;
  active?: boolean;
}

export function KpiCard({
  title,
  value,
  deltaText,
  deltaTone = "neutral",
  meta = [],
  onClick,
  active = false,
}: KpiCardProps) {
  const toneClass =
    deltaTone === "positive"
      ? "text-[#22C9A0]"
      : deltaTone === "negative"
      ? "text-[#F15B68]"
      : deltaTone === "warning"
      ? "text-[#F5B942]"
      : "text-[#929EB3]";

  const baseClass = `metric-card w-full text-left rounded-lg border p-4 transition-colors ${
    active
      ? "border-[#6578FF] bg-[#192235]"
      : "border-[#273449] bg-[#111827] hover:bg-[#192235]/80"
  }`;

  const content = (
    <>
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-xs font-medium text-[#929EB3]">{title}</span>
        {deltaText && (
          <span className={`font-mono-tabular text-xs font-medium ${toneClass}`}>
            {deltaText}
          </span>
        )}
      </div>
      <div className="font-mono-tabular mt-2 text-2xl font-semibold tracking-tight text-[#F2F5FC]">
        {value}
      </div>
      {meta.length > 0 && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-[#929EB3]">
          {meta.map((m, i) => (
            <React.Fragment key={i}>
              {i > 0 && <span aria-hidden="true">·</span>}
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
    <div className="section-heading mb-5 flex flex-wrap items-end justify-between gap-4 border-b border-[#273449] pb-4">
      <div>
        <h2 className="text-xl font-semibold tracking-tight text-[#F2F5FC]">{title}</h2>
        {subtitle && <p className="mt-1 text-sm text-[#929EB3]">{subtitle}</p>}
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
          className="h-11 animate-pulse rounded border border-[#273449]/60 bg-[#111827]"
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
    <div className="rounded-lg border border-[#273449] bg-[#111827] px-6 py-10 text-center">
      <h3 className="text-sm font-semibold text-[#F2F5FC]">{title}</h3>
      <p className="mx-auto mt-1.5 max-w-md text-xs text-[#929EB3]">{description}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-4 rounded-md bg-[#6578FF] px-4 py-2 text-xs font-medium text-[#F2F5FC] transition-colors hover:bg-[#5366ee] whitespace-nowrap"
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
    <div className="rounded-lg border border-[#F15B68]/40 bg-[#111827] px-5 py-4 text-xs text-[#F15B68]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span>{message}</span>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="rounded border border-[#F15B68]/50 px-3 py-1 text-xs font-medium text-[#F2F5FC] hover:bg-[#F15B68]/20 whitespace-nowrap"
          >
            Coba Lagi
          </button>
        )}
      </div>
    </div>
  );
}
