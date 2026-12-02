import { desc, eq } from "drizzle-orm";
import { db } from "../db/index.ts";
import {
  economicDataQualityResults,
  economicIndicators,
  economicObservations,
  economicSources,
} from "../db/schema.ts";
import { evaluateIndicatorDataQuality } from "../engines/dataQualityEngine.ts";

export async function runDataQualityEvaluation(targetIndicatorCode?: string) {
  const allSources = await db.select().from(economicSources);
  const sourceRatingMap = new Map<string, number>();
  for (const s of allSources) {
    sourceRatingMap.set(s.code, Number(s.dataQualityRating ?? 92));
  }

  const indicators = targetIndicatorCode
    ? await db
        .select()
        .from(economicIndicators)
        .where(eq(economicIndicators.code, targetIndicatorCode))
    : await db.select().from(economicIndicators);

  const results: Array<{
    indicatorCode: string;
    indicatorName: string;
    frequency: string;
    overallQualityScore: number;
    completenessPct: number;
    missingPeriodsCount: number;
    outlierCount: number;
    staleFlag: boolean;
  }> = [];

  for (const ind of indicators) {
    const obs = await db
      .select()
      .from(economicObservations)
      .where(eq(economicObservations.indicatorId, ind.id))
      .orderBy(economicObservations.observationDate);

    const sourceScore = sourceRatingMap.get(ind.sourceCode) ?? 90;
    const scorecard = evaluateIndicatorDataQuality({
      observations: obs.map((o) => ({
        observationDate: o.observationDate,
        value: Number(o.value),
        validationStatus: o.validationStatus,
        qualityStatus: o.qualityStatus,
      })),
      frequency: ind.frequency,
      sourceReliabilityScore: sourceScore,
    });

    await db
      .insert(economicDataQualityResults)
      .values({
        indicatorId: ind.id,
        completenessPct: scorecard.completenessPct.toFixed(2),
        accuracyEvidenceScore: scorecard.accuracyEvidenceScore.toFixed(2),
        timelinessScore: scorecard.timelinessScore.toFixed(2),
        consistencyScore: scorecard.consistencyScore.toFixed(2),
        validityScore: scorecard.validityScore.toFixed(2),
        uniquenessScore: scorecard.uniquenessScore.toFixed(2),
        sourceReliabilityScore: scorecard.sourceReliabilityScore.toFixed(2),
        overallQualityScore: scorecard.overallQualityScore.toFixed(2),
        missingPeriodsCount: scorecard.missingPeriodsCount,
        duplicateCount: scorecard.duplicateCount,
        outlierCount: scorecard.outlierCount,
        staleFlag: scorecard.staleFlag,
        detailsJson: {
          missingDates: scorecard.missingDates,
          sourceCode: ind.sourceCode,
        },
        evaluatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: economicDataQualityResults.indicatorId,
        set: {
          completenessPct: scorecard.completenessPct.toFixed(2),
          accuracyEvidenceScore: scorecard.accuracyEvidenceScore.toFixed(2),
          timelinessScore: scorecard.timelinessScore.toFixed(2),
          consistencyScore: scorecard.consistencyScore.toFixed(2),
          validityScore: scorecard.validityScore.toFixed(2),
          uniquenessScore: scorecard.uniquenessScore.toFixed(2),
          sourceReliabilityScore: scorecard.sourceReliabilityScore.toFixed(2),
          overallQualityScore: scorecard.overallQualityScore.toFixed(2),
          missingPeriodsCount: scorecard.missingPeriodsCount,
          duplicateCount: scorecard.duplicateCount,
          outlierCount: scorecard.outlierCount,
          staleFlag: scorecard.staleFlag,
          detailsJson: {
            missingDates: scorecard.missingDates,
            sourceCode: ind.sourceCode,
          },
          evaluatedAt: new Date(),
        },
      });

    results.push({
      indicatorCode: ind.code,
      indicatorName: ind.name,
      frequency: ind.frequency,
      overallQualityScore: scorecard.overallQualityScore,
      completenessPct: scorecard.completenessPct,
      missingPeriodsCount: scorecard.missingPeriodsCount,
      outlierCount: scorecard.outlierCount,
      staleFlag: scorecard.staleFlag,
    });
  }

  return results;
}

export async function getDataQualityDashboard() {
  const rows = await db
    .select({
      id: economicDataQualityResults.id,
      indicatorId: economicDataQualityResults.indicatorId,
      completenessPct: economicDataQualityResults.completenessPct,
      accuracyEvidenceScore: economicDataQualityResults.accuracyEvidenceScore,
      timelinessScore: economicDataQualityResults.timelinessScore,
      consistencyScore: economicDataQualityResults.consistencyScore,
      validityScore: economicDataQualityResults.validityScore,
      uniquenessScore: economicDataQualityResults.uniquenessScore,
      sourceReliabilityScore: economicDataQualityResults.sourceReliabilityScore,
      overallQualityScore: economicDataQualityResults.overallQualityScore,
      missingPeriodsCount: economicDataQualityResults.missingPeriodsCount,
      duplicateCount: economicDataQualityResults.duplicateCount,
      outlierCount: economicDataQualityResults.outlierCount,
      staleFlag: economicDataQualityResults.staleFlag,
      detailsJson: economicDataQualityResults.detailsJson,
      evaluatedAt: economicDataQualityResults.evaluatedAt,
      indicatorCode: economicIndicators.code,
      indicatorName: economicIndicators.name,
      frequency: economicIndicators.frequency,
      sourceCode: economicIndicators.sourceCode,
    })
    .from(economicDataQualityResults)
    .innerJoin(
      economicIndicators,
      eq(economicDataQualityResults.indicatorId, economicIndicators.id)
    )
    .orderBy(desc(economicDataQualityResults.evaluatedAt));

  const avgQuality =
    rows.length > 0
      ? Math.round(
          (rows.reduce((s, r) => s + Number(r.overallQualityScore), 0) / rows.length) * 100
        ) / 100
      : 0;
  const totalMissing = rows.reduce((s, r) => s + r.missingPeriodsCount, 0);
  const totalOutliers = rows.reduce((s, r) => s + r.outlierCount, 0);
  const staleCount = rows.filter((r) => r.staleFlag).length;

  return {
    summary: {
      evaluatedIndicators: rows.length,
      averageQualityScore: avgQuality,
      totalMissingPeriods: totalMissing,
      totalOutliers,
      staleIndicators: staleCount,
    },
    records: rows,
  };
}
