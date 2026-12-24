import { useId } from "react";

interface SparklineProps {
  values: number[];
  width?: number;
  height?: number;
  color?: string;
  showArea?: boolean;
  showEndDot?: boolean;
  className?: string;
  label?: string;
}

export function Sparkline({
  values,
  width = 88,
  height = 24,
  color,
  showArea = true,
  showEndDot = true,
  className = "",
  label = "Tren mini",
}: SparklineProps) {
  const gradId = useId().replace(/:/g, "");
  const clean = values.filter((v) => typeof v === "number" && Number.isFinite(v));
  if (clean.length < 2) {
    return (
      <span
        className={`inline-block align-middle text-[10px] text-[#9E978A] ${className}`}
        aria-label={label}
      >
        —
      </span>
    );
  }

  const min = Math.min(...clean);
  const max = Math.max(...clean);
  const range = max - min || 1;
  const padX = 2.5;
  const padY = 3;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;

  const isUp = clean[clean.length - 1] >= clean[0];
  const stroke = color ?? (isUp ? "#006BA2" : "#E3120B");

  const coords = clean.map((v, idx) => {
    const x = padX + (idx / (clean.length - 1)) * innerW;
    const y = padY + innerH - ((v - min) / range) * innerH;
    return [x, y] as const;
  });

  const linePath = coords
    .map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`)
    .join(" ");

  const areaPath = `${linePath} L${coords[coords.length - 1][0].toFixed(1)},${(height - 1).toFixed(1)} L${coords[0][0].toFixed(1)},${(height - 1).toFixed(1)} Z`;
  const [lastX, lastY] = coords[coords.length - 1];

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={`${label}: ${isUp ? "naik" : "turun"}`}
      className={`overflow-visible ${className}`}
    >
      {showArea && (
        <defs>
          <linearGradient id={`sp-${gradId}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={stroke} stopOpacity="0.22" />
            <stop offset="100%" stopColor={stroke} stopOpacity="0.01" />
          </linearGradient>
        </defs>
      )}
      {showArea && <path d={areaPath} fill={`url(#sp-${gradId})`} className="anim-spark-area" />}
      <path
        d={linePath}
        fill="none"
        stroke={stroke}
        strokeWidth="1.65"
        strokeLinecap="round"
        strokeLinejoin="round"
        pathLength={100}
        className="anim-spark-line"
      />
      {showEndDot && (
        <circle cx={lastX} cy={lastY} r="2.2" fill={stroke} className="anim-spark-dot" />
      )}
    </svg>
  );
}
