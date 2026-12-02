export type ModuleStatus =
  | "NOT_STARTED"
  | "IN_PROGRESS"
  | "PARTIAL"
  | "COMPLETED"
  | "BLOCKED"
  | "NEEDS_REVIEW";

export interface WeightedCompletionScores {
  db: number; // 0..1 (15%)
  api: number; // 0..1 (20%)
  logic: number; // 0..1 (20%)
  ui: number; // 0..1 (15%)
  integration: number; // 0..1 (15%)
  testing: number; // 0..1 (15%)
}

export function computeWeightedCompletion(scores: WeightedCompletionScores): number {
  const clamp = (v: number) => Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0));
  const total =
    clamp(scores.db) * 15 +
    clamp(scores.api) * 20 +
    clamp(scores.logic) * 20 +
    clamp(scores.ui) * 15 +
    clamp(scores.integration) * 15 +
    clamp(scores.testing) * 15;
  return Math.round(total * 100) / 100;
}

export function determineModuleStatus(params: {
  completionPct: number;
  hasMissingSubmodules: boolean;
  blockedByDependency: boolean;
  allCriticalLayersComplete: boolean;
  needsApprovalReview?: boolean;
}): ModuleStatus {
  if (params.blockedByDependency && params.completionPct === 0) return "BLOCKED";
  if (params.completionPct === 0) return "NOT_STARTED";
  if (params.needsApprovalReview && params.allCriticalLayersComplete && !params.hasMissingSubmodules) {
    return "NEEDS_REVIEW";
  }
  if (
    params.allCriticalLayersComplete &&
    !params.hasMissingSubmodules &&
    params.completionPct >= 99.9
  ) {
    return "COMPLETED";
  }
  if (params.completionPct > 0) return "PARTIAL";
  return "NOT_STARTED";
}
