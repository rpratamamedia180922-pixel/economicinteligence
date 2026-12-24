import React, { useEffect, useRef, useState } from "react";
import { Sparkline } from "./Sparkline";

interface ParsedMetric {
  prefix: string;
  target: number;
  suffix: string;
  decimals: number;
  decimalChar: "." | ",";
  thousandChar: "." | "," | "";
}

function parseSingleMetric(raw: string): ParsedMetric | null {
  const trimmed = raw.trim();
  // Skip compound strings like "4 / 19" or "2026-12" or placeholders like "—"
  if (!trimmed || trimmed === "—" || /[/:]/.test(trimmed)) return null;
  const match = trimmed.match(/^([^\d-]*)(-?\d{1,3}(?:[.,]\d{3})*(?:[.,]\d+)?|-?\d+(?:[.,]\d+)?)(.*)$/);
  if (!match) return null;
  const [, prefix, numStr, suffix] = match;
  // Don't animate year-like bare 4-digit numbers if suffix is empty? Safe enough to animate counts too.
  let decimalChar: "." | "," = ".";
  let thousandChar: "." | "," | "" = "";
  let normalized = numStr;
  let decimals = 0;

  const hasDot = numStr.includes(".");
  const hasComma = numStr.includes(",");

  if (hasDot && hasComma) {
    if (numStr.lastIndexOf(",") > numStr.lastIndexOf(".")) {
      thousandChar = ".";
      decimalChar = ",";
      normalized = numStr.replace(/\./g, "").replace(",", ".");
    } else {
      thousandChar = ",";
      decimalChar = ".";
      normalized = numStr.replace(/,/g, "");
    }
    decimals = normalized.split(".")[1]?.length ?? 0;
  } else if (hasComma) {
    const parts = numStr.split(",");
    if (parts.length === 2 && parts[1].length <= 2) {
      decimalChar = ",";
      normalized = numStr.replace(",", ".");
      decimals = parts[1].length;
    } else {
      thousandChar = ",";
      normalized = numStr.replace(/,/g, "");
    }
  } else if (hasDot) {
    const parts = numStr.split(".");
    if (parts.length === 2 && parts[1].length === 3 && Math.abs(Number(parts[0])) >= 1 && !suffix.includes("%")) {
      // Indonesian thousands separator e.g. "Rp 18.380"
      thousandChar = ".";
      normalized = numStr.replace(/\./g, "");
    } else if (parts.length > 2) {
      thousandChar = ".";
      normalized = numStr.replace(/\./g, "");
    } else if (parts.length === 2) {
      decimalChar = ".";
      decimals = parts[1].length;
    }
  }

  const target = Number(normalized);
  if (!Number.isFinite(target)) return null;
  return { prefix, target, suffix, decimals, decimalChar, thousandChar };
}

function formatAnimatedMetric(value: number, meta: ParsedMetric): string {
  const fixed = value.toFixed(meta.decimals);
  let [intPart, decPart] = fixed.split(".");
  if (meta.thousandChar) {
    intPart = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, meta.thousandChar);
  }
  const numOut = decPart !== undefined ? `${intPart}${meta.decimalChar}${decPart}` : intPart;
  return `${meta.prefix}${numOut}${meta.suffix}`;
}

function AnimatedKpiValue({ value }: { value: string }) {
  const parsed = parseSingleMetric(value);
  const [display, setDisplay] = useState(value);
  const prevRef = useRef<number>(0);

  useEffect(() => {
    if (!parsed) {
      setDisplay(value);
      return;
    }
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      prevRef.current = parsed.target;
      setDisplay(value);
      return;
    }

    const startVal = prevRef.current;
    const endVal = parsed.target;
    const duration = 680;
    let rafId = 0;
    const startTime = performance.now();

    const tick = (now: number) => {
      const t = Math.min(1, (now - startTime) / duration);
      // Ease-out cubic for snappy institutional feel
      const eased = 1 - Math.pow(1 - t, 3);
      const current = startVal + (endVal - startVal) * eased;
      if (t >= 1) {
        prevRef.current = endVal;
        setDisplay(value);
      } else {
        setDisplay(formatAnimatedMetric(current, parsed));
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [value]);

  return <>{display}</>;
}

interface KpiCardProps {
  title: string;
  value: string;
  deltaText?: string;
  deltaTone?: "positive" | "negative" | "neutral" | "warning";
  meta?: string[];
  sparkline?: number[];
  sparklineColor?: string;
  onClick?: () => void;
  active?: boolean;
}

export function KpiCard({
  title,
  value,
  deltaText,
  deltaTone = "neutral",
  meta = [],
  sparkline,
  sparklineColor,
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

  const baseClass = `metric-card w-full text-left px-3.5 py-3 active:scale-[0.99] ${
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
          <span className={`font-mono-tabular anim-badge-pop shrink-0 text-[11px] font-semibold ${toneClass}`}>
            {deltaText}
          </span>
        )}
      </div>
      <div className="mt-1 flex items-end justify-between gap-2">
        <div className="font-mono-tabular text-xl font-semibold tracking-tight text-[#121212]">
          <AnimatedKpiValue value={value} />
        </div>
        {sparkline && sparkline.length >= 2 && (
          <Sparkline
            values={sparkline}
            width={78}
            height={24}
            color={sparklineColor}
            label={`Tren ${title}`}
            className="shrink-0"
          />
        )}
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
    <div className="space-y-2.5">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="anim-skeleton h-9 rounded-md border border-[#E6E2DA]"
          style={{ animationDelay: `${i * 90}ms` }}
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
    <div className="glass-bento anim-badge-pop px-5 py-8 text-center">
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
    <div className="anim-badge-pop rounded-md border border-t-2 border-[#D6D1C7] border-t-[#B91C1C] bg-white px-4 py-3 text-xs text-[#B91C1C] shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="font-medium">{message}</span>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="rounded-[2px] border border-[#B91C1C] px-3 py-1 text-xs font-semibold text-[#B91C1C] transition-colors hover:bg-[#B91C1C] hover:text-white whitespace-nowrap"
          >
            Coba Lagi
          </button>
        )}
      </div>
    </div>
  );
}
