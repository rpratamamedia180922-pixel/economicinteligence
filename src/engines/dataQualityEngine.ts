export type ValidationStatus = "VALID" | "WARNING" | "REJECTED" | "NEEDS_REVIEW";
export type MissingTreatment =
  | "none"
  | "missing"
  | "not_published"
  | "not_applicable"
  | "discontinued"
  | "estimated";

export interface RawObservationInput {
  observationDate: string;
  value: number;
  consensusValue?: number;
  publicationDate?: string;
  sourceAttribution?: string;
  reason?: string;
}

export interface ValidatedObservationRow {
  observationDate: string;
  value: number;
  consensusValue?: number;
  publicationDate: string;
  sourceAttribution: string;
  reason?: string;
  validationStatus: ValidationStatus;
  validationMessages: string[];
  isOutlier: boolean;
  zScore: number | null;
  isDuplicateInBatch: boolean;
}

export interface BatchValidationReport {
  validRows: ValidatedObservationRow[];
  rejectedRows: Array<ValidatedObservationRow>;
  warningCount: number;
  outlierCount: number;
  duplicateCount: number;
  rejectedCount: number;
}

function median(nums: number[]): number {
  if (nums.length === 0) return 0;
  const sorted = [...nums].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

/**
 * Validates incoming observations across schema, date, range, duplicate, and robust MAD outlier checks.
 * Important rule: Statistical outliers receive NEEDS_REVIEW / WARNING status — they are NOT auto-deleted.
 */
export function validateObservationBatch(
  rows: RawObservationInput[],
  historicalValues: number[],
  options: { unit: string; category: string }
): BatchValidationReport {
  const seenDates = new Set<string>();
  const validRows: ValidatedObservationRow[] = [];
  const rejectedRows: ValidatedObservationRow[] = [];
  let warningCount = 0;
  let outlierCount = 0;
  let duplicateCount = 0;

  const referencePool = [
    ...historicalValues.filter((v) => Number.isFinite(v)),
    ...rows.map((r) => r.value).filter((v) => Number.isFinite(v)),
  ];
  const med = median(referencePool);
  const absDevs = referencePool.map((v) => Math.abs(v - med));
  const mad = median(absDevs);
  // Fallback std dev if MAD is zero
  const mean =
    referencePool.length > 0
      ? referencePool.reduce((s, v) => s + v, 0) / referencePool.length
      : 0;
  const stdDev =
    referencePool.length > 1
      ? Math.sqrt(
          referencePool.reduce((s, v) => s + (v - mean) ** 2, 0) / referencePool.length
        )
      : 0;

  for (const row of rows) {
    const msgs: string[] = [];
    let status: ValidationStatus = "VALID";
    const dateOk = /^\d{4}-\d{2}-\d{2}$/.test(row.observationDate);
    const valOk = typeof row.value === "number" && Number.isFinite(row.value);
    const isDuplicateInBatch = seenDates.has(row.observationDate);

    if (row.observationDate) seenDates.add(row.observationDate);

    if (!dateOk) {
      msgs.push("Tanggal harus berformat YYYY-MM-DD.");
      status = "REJECTED";
    } else if (!valOk) {
      msgs.push("Nilai observasi bukan angka finite yang valid.");
      status = "REJECTED";
    } else if (isDuplicateInBatch) {
      msgs.push(`Duplikat tanggal observasi dalam batch: ${row.observationDate}`);
      duplicateCount++;
      status = "REJECTED";
    }

    // Physical / domain range guardrails
    if (status !== "REJECTED") {
      if (
        (options.category === "fx" || options.category === "commodity" || options.category === "energy") &&
        row.value <= 0
      ) {
        msgs.push(`Nilai negatif atau nol tidak wajar untuk kategori ${options.category}.`);
        status = "REJECTED";
      } else if (options.unit === "%" && (row.value < -50 || row.value > 250)) {
        msgs.push("Nilai persentase di luar batas wajar (-50% s/d 250%).");
        status = "WARNING";
      }
    }

    // Robust statistical outlier detection (Modified Z-score)
    let isOutlier = false;
    let zScore: number | null = null;
    if (status !== "REJECTED" && referencePool.length >= 6) {
      if (mad > 1e-9) {
        zScore = (0.6745 * (row.value - med)) / mad;
      } else if (stdDev > 1e-9) {
        zScore = (row.value - mean) / stdDev;
      } else {
        zScore = 0;
      }

      if (zScore !== null && Math.abs(zScore) > 3.5) {
        isOutlier = true;
        outlierCount++;
        status = "NEEDS_REVIEW";
        msgs.push(
          `Outlier statistik terdeteksi (Modified Z-Score = ${zScore.toFixed(2)}); ditandai NEEDS_REVIEW tanpa dihapus otomatis.`
        );
      }
    }

    if (status === "WARNING" || status === "NEEDS_REVIEW") {
      warningCount++;
    }

    const resultRow: ValidatedObservationRow = {
      observationDate: row.observationDate,
      value: row.value,
      consensusValue: row.consensusValue,
      publicationDate: row.publicationDate ?? new Date().toISOString().slice(0, 10),
      sourceAttribution: row.sourceAttribution ?? "Verified Manual Entry",
      reason: row.reason,
      validationStatus: status,
      validationMessages: msgs,
      isOutlier,
      zScore: zScore !== null ? Math.round(zScore * 100) / 100 : null,
      isDuplicateInBatch,
    };

    if (status === "REJECTED") {
      rejectedRows.push(resultRow);
    } else {
      validRows.push(resultRow);
    }
  }

  return {
    validRows,
    rejectedRows,
    warningCount,
    outlierCount,
    duplicateCount,
    rejectedCount: rejectedRows.length,
  };
}

export function detectMissingPeriods(
  sortedDates: string[],
  frequency: string
): {
  expectedCount: number;
  actualCount: number;
  missingCount: number;
  missingDates: string[];
} {
  if (sortedDates.length < 2) {
    return {
      expectedCount: sortedDates.length,
      actualCount: sortedDates.length,
      missingCount: 0,
      missingDates: [],
    };
  }

  const clean = Array.from(new Set(sortedDates)).sort();
  if (frequency === "monthly") {
    const start = new Date(`${clean[0]}T00:00:00Z`);
    const end = new Date(`${clean[clean.length - 1]}T00:00:00Z`);
    const existingMonths = new Set(clean.map((d) => d.slice(0, 7)));
    const missingDates: string[] = [];
    let expectedCount = 0;
    const cursor = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 1));
    const endMonth = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), 1));
    while (cursor <= endMonth && expectedCount < 600) {
      expectedCount++;
      const ym = cursor.toISOString().slice(0, 7);
      if (!existingMonths.has(ym)) {
        missingDates.push(`${ym}-01`);
      }
      cursor.setUTCMonth(cursor.getUTCMonth() + 1);
    }
    return {
      expectedCount,
      actualCount: existingMonths.size,
      missingCount: missingDates.length,
      missingDates,
    };
  }

  if (frequency === "quarterly") {
    const existingYqs = new Set(
      clean.map((d) => {
        const y = d.slice(0, 4);
        const m = Number(d.slice(5, 7));
        const q = Math.ceil(m / 3);
        return `${y}-Q${q}`;
      })
    );
    const startY = Number(clean[0].slice(0, 4));
    const startQ = Math.ceil(Number(clean[0].slice(5, 7)) / 3);
    const endY = Number(clean[clean.length - 1].slice(0, 4));
    const endQ = Math.ceil(Number(clean[clean.length - 1].slice(5, 7)) / 3);
    const missingDates: string[] = [];
    let expectedCount = 0;
    let y = startY;
    let q = startQ;
    while ((y < endY || (y === endY && q <= endQ)) && expectedCount < 200) {
      expectedCount++;
      const key = `${y}-Q${q}`;
      if (!existingYqs.has(key)) missingDates.push(key);
      q++;
      if (q > 4) {
        q = 1;
        y++;
      }
    }
    return {
      expectedCount,
      actualCount: existingYqs.size,
      missingCount: missingDates.length,
      missingDates,
    };
  }

  return {
    expectedCount: clean.length,
    actualCount: clean.length,
    missingCount: 0,
    missingDates: [],
  };
}

export interface DataQualityScorecard {
  completenessPct: number;
  accuracyEvidenceScore: number;
  timelinessScore: number;
  consistencyScore: number;
  validityScore: number;
  uniquenessScore: number;
  sourceReliabilityScore: number;
  overallQualityScore: number;
  missingPeriodsCount: number;
  duplicateCount: number;
  outlierCount: number;
  staleFlag: boolean;
  missingDates: string[];
}

export function evaluateIndicatorDataQuality(params: {
  observations: Array<{
    observationDate: string;
    value: number;
    validationStatus?: string;
    qualityStatus?: string;
  }>;
  frequency: string;
  sourceReliabilityScore: number;
  referenceDateIso?: string;
}): DataQualityScorecard {
  const obs = [...params.observations].sort((a, b) =>
    a.observationDate.localeCompare(b.observationDate)
  );
  const dates = obs.map((o) => o.observationDate);
  const periodGap = detectMissingPeriods(dates, params.frequency);

  const uniqueDatesCount = new Set(dates).size;
  const duplicateCount = Math.max(0, dates.length - uniqueDatesCount);
  const completenessPct =
    periodGap.expectedCount > 0
      ? Math.round((periodGap.actualCount / periodGap.expectedCount) * 10000) / 100
      : obs.length > 0
      ? 100
      : 0;

  const outlierCount = obs.filter(
    (o) => o.validationStatus === "NEEDS_REVIEW" || o.validationStatus === "WARNING"
  ).length;
  const rejectedCount = obs.filter((o) => o.validationStatus === "REJECTED").length;
  const validRatio =
    obs.length > 0 ? Math.max(0, (obs.length - rejectedCount) / obs.length) : 0;
  const validityScore = Math.round(validRatio * 10000) / 100;
  const uniquenessScore =
    obs.length > 0 ? Math.round(((obs.length - duplicateCount) / obs.length) * 10000) / 100 : 100;

  // Timeliness check against reference date (default now)
  const refMs = params.referenceDateIso
    ? new Date(params.referenceDateIso).getTime()
    : Date.now();
  const latestObsDate = dates[dates.length - 1];
  const ageDays = latestObsDate
    ? Math.max(0, (refMs - new Date(`${latestObsDate}T00:00:00Z`).getTime()) / 86_400_000)
    : 999;
  const maxFreshDays =
    params.frequency === "daily"
      ? 14
      : params.frequency === "weekly"
      ? 30
      : params.frequency === "monthly"
      ? 65
      : params.frequency === "quarterly"
      ? 160
      : 450;
  const staleFlag = ageDays > maxFreshDays;
  const timelinessScore = staleFlag
    ? Math.max(40, Math.round((maxFreshDays / Math.max(1, ageDays)) * 10000) / 100)
    : 98;

  const accuracyEvidenceScore =
    obs.filter((o) => o.qualityStatus === "verified").length > 0 ? 96 : 80;
  const consistencyScore = outlierCount === 0 ? 100 : Math.max(70, 100 - outlierCount * 5);

  const overallQualityScore =
    Math.round(
      (completenessPct * 0.2 +
        accuracyEvidenceScore * 0.15 +
        timelinessScore * 0.15 +
        consistencyScore * 0.15 +
        validityScore * 0.15 +
        uniquenessScore * 0.1 +
        params.sourceReliabilityScore * 0.1) *
        100
    ) / 100;

  return {
    completenessPct,
    accuracyEvidenceScore,
    timelinessScore,
    consistencyScore,
    validityScore,
    uniquenessScore,
    sourceReliabilityScore: params.sourceReliabilityScore,
    overallQualityScore,
    missingPeriodsCount: periodGap.missingCount,
    duplicateCount,
    outlierCount,
    staleFlag,
    missingDates: periodGap.missingDates.slice(0, 10),
  };
}
