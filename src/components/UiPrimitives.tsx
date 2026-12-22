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
      ? "text-[#146C43]"
      : deltaTone === "negative"
      ? "text-[#B91C1C]"
      : deltaTone === "warning"
      ? "text-[#B45309]"
      : "text-[#59554E]";

  const baseClass = `metric-card w-full text-left px-3.5 py-3 ${
    active
      ? "border-[#E3120B]/50 ring-1 ring-[#E3120B]/20"
      : ""
  }`;

  const content = (
    <>
      <div className="flex items-baseline justify-between gap-2">
        <span className="truncate text-[11px] font-semibold tracking-wide text-[#59554E]">
          {title}
        </span>
        {deltaText && (
          <span className={`font-mono-tabular shrink-0 text-[11px] font-semibold ${toneClass}`}>
            {deltaText}
          </span>
        )}
      </div>
      <div className="font-mono-tabular mt-1 text-xl font-semibold tracking-tight text-[#121212]">
        {value}
      </div>
      {meta.length > 0 && (
        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px] text-[#59554E]">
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
    <div className="section-heading mb-3 flex flex-wrap items-end justify-between gap-3 border-b border-[#121212] pb-2">
      <div>
        <h2 className="font-serif text-lg font-bold leading-tight tracking-tight text-[#121212]">
          {title}
        </h2>
        {subtitle && <p className="mt-0.5 text-xs text-[#59554E]">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-1.5">{actions}</div>}
    </div>
  );
}

export function LoadingSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-2">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="h-9 animate-pulse border border-[#E6E2DA] bg-[#EDE9E0]"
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
    <div className="glass-bento px-5 py-8 text-center">
      <h3 className="font-serif text-sm font-bold text-[#121212]">{title}</h3>
      <p className="mx-auto mt-1 max-w-md text-xs text-[#59554E]">{description}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="btn-red-gradient mt-3.5 rounded-md px-4 py-2 text-xs font-semibold whitespace-nowrap"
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
    <div className="border border-t-2 border-[#D6D1C7] border-t-[#B91C1C] bg-white px-4 py-3 text-xs text-[#B91C1C]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="font-medium">{message}</span>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="rounded-[2px] border border-[#B91C1C] px-3 py-1 text-xs font-semibold text-[#B91C1C] hover:bg-[#B91C1C] hover:text-white whitespace-nowrap"
          >
            Coba Lagi
          </button>
        )}
      </div>
    </div>
  );
}
