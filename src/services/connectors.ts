import { and, eq } from "drizzle-orm";
import { db } from "../db/index.ts";
import {
  economicDataIngestionJobs,
  economicDataVintages,
  economicIndicators,
  economicObservations,
  economicSources,
  economicSyncLogs,
} from "../db/schema.ts";
import { validateObservationBatch } from "../engines/dataQualityEngine.ts";
import { runDataQualityEvaluation } from "./dataQualityService.ts";

export interface SyncResult {
  jobId: string;
  sourceCode: string;
  status: "success" | "partial" | "failed";
  providerStatus:
    | "connected"
    | "disconnected"
    | "auth_required"
    | "rate_limited"
    | "error"
    | "not_configured";
  recordsIngested: number;
  recordsUpdated: number;
  recordsRejected: number;
  retryCount: number;
  details: string[];
  errorMessage?: string;
}

async function fetchWithRetry(
  url: string,
  maxRetries = 2,
  baseDelayMs = 450
): Promise<{ response: Response; retriesUsed: number }> {
  let attempt = 0;
  let lastError: unknown = null;
  while (attempt <= maxRetries) {
    try {
      const resp = await fetch(url, { signal: AbortSignal.timeout(8000) });
      if (resp.status === 429 && attempt < maxRetries) {
        await new Promise((r) => setTimeout(r, baseDelayMs * 2 ** attempt));
        attempt++;
        continue;
      }
      return { response: resp, retriesUsed: attempt };
    } catch (err) {
      lastError = err;
      if (attempt < maxRetries) {
        await new Promise((r) => setTimeout(r, baseDelayMs * 2 ** attempt));
      }
      attempt++;
    }
  }
  throw lastError instanceof Error ? lastError : new Error("Network timeout after retries");
}

export async function syncOfficialSource(
  sourceCode: string,
  triggeredByUid = "system"
): Promise<SyncResult> {
  const startedAt = new Date();
  let fetched = 0;
  let ingested = 0;
  let updated = 0;
  let rejected = 0;
  let retryCount = 0;
  const details: string[] = [];
  const logs: string[] = [
    `[${startedAt.toISOString()}] SOURCE=${sourceCode} → EXTRACT started`,
  ];

  const [sourceRec] = await db
    .select()
    .from(economicSources)
    .where(eq(economicSources.code, sourceCode))
    .limit(1);

  if (sourceRec && !sourceRec.enabled) {
    const [job] = await db
      .insert(economicDataIngestionJobs)
      .values({
        sourceCode,
        jobType: "api_sync",
        status: "failed",
        recordsFetched: 0,
        recordsInserted: 0,
        recordsUpdated: 0,
        recordsRejected: 0,
        errorCount: 1,
        retryCount: 0,
        executionLogs: [`Provider ${sourceCode} dinonaktifkan di Source Registry.`],
        triggeredByUid,
        startedAt,
        completedAt: new Date(),
      })
      .returning();

    return {
      jobId: job.id,
      sourceCode,
      status: "failed",
      providerStatus: "disconnected",
      recordsIngested: 0,
      recordsUpdated: 0,
      recordsRejected: 0,
      retryCount: 0,
      details: [],
      errorMessage: `Provider ${sourceCode} dinonaktifkan.`,
    };
  }

  let finalProviderStatus: SyncResult["providerStatus"] = "connected";

  try {
    const upsertValidatedObservations = async (
      indicatorCode: string,
      candidateRows: Array<{ observationDate: string; value: number; sourceAttribution: string }>
    ) => {
      fetched += candidateRows.length;
      const [ind] = await db
        .select()
        .from(economicIndicators)
        .where(eq(economicIndicators.code, indicatorCode))
        .limit(1);
      if (!ind) return;

      const histObs = await db
        .select()
        .from(economicObservations)
        .where(eq(economicObservations.indicatorId, ind.id));

      const validation = validateObservationBatch(
        candidateRows,
        histObs.map((h) => Number(h.value)),
        { unit: ind.unit, category: ind.category }
      );
      rejected += validation.rejectedCount;
      if (validation.outlierCount > 0) {
        logs.push(
          `VALIDATE ${indicatorCode}: ${validation.outlierCount} outlier ditandai NEEDS_REVIEW`
        );
      }

      const [vintage] = await db
        .insert(economicDataVintages)
        .values({
          vintageLabel: `${sourceCode}-${new Date().toISOString().slice(0, 10)}`,
          sourceCode,
          notes: `Official connector ingestion for ${indicatorCode}`,
        })
        .returning();

      for (const row of validation.validRows) {
        const existing = await db
          .select()
          .from(economicObservations)
          .where(
            and(
              eq(economicObservations.indicatorId, ind.id),
              eq(economicObservations.observationDate, row.observationDate)
            )
          )
          .limit(1);

        if (existing.length > 0) {
          await db
            .update(economicObservations)
            .set({
              value: row.value.toFixed(6),
              validationStatus: row.validationStatus,
              vintageDate: new Date().toISOString().slice(0, 10),
              publicationDate: row.publicationDate,
              sourceAttribution: row.sourceAttribution,
              vintageId: vintage.id,
              updatedAt: new Date(),
            })
            .where(eq(economicObservations.id, existing[0].id));
          updated++;
        } else {
          await db.insert(economicObservations).values({
            indicatorId: ind.id,
            observationDate: row.observationDate,
            periodStart: row.observationDate,
            periodEnd: row.observationDate,
            publicationDate: row.publicationDate,
            vintageDate: new Date().toISOString().slice(0, 10),
            validationStatus: row.validationStatus,
            value: row.value.toFixed(6),
            qualityStatus: "verified",
            sourceAttribution: row.sourceAttribution,
            vintageId: vintage.id,
          });
          ingested++;
        }
        details.push(`${indicatorCode} (${row.observationDate}): ${row.value.toFixed(2)}`);
      }
      await runDataQualityEvaluation(indicatorCode);
    };

    if (sourceCode === "FRANKFURTER_ECB") {
      const url = "https://api.frankfurter.dev/v1/latest?base=USD&symbols=IDR,EUR,CNY,SGD,JPY,MYR";
      const { response: resp, retriesUsed } = await fetchWithRetry(url);
      retryCount += retriesUsed;
      if (resp.status === 429) {
        finalProviderStatus = "rate_limited";
        throw new Error("Frankfurter ECB rate-limited (HTTP 429).");
      }
      if (!resp.ok) {
        finalProviderStatus = "error";
        throw new Error(`Frankfurter API returned HTTP ${resp.status}`);
      }
      const data = (await resp.json()) as {
        date: string;
        rates: Record<string, number>;
      };

      const usdIdr = data.rates.IDR;
      const obsDate = data.date;
      if (usdIdr) {
        const fxMappings: Array<{ code: string; value: number }> = [
          { code: "FX_USD_IDR", value: usdIdr },
          ...(data.rates.EUR ? [{ code: "FX_EUR_IDR", value: usdIdr / data.rates.EUR }] : []),
          ...(data.rates.CNY ? [{ code: "FX_CNY_IDR", value: usdIdr / data.rates.CNY }] : []),
          ...(data.rates.SGD ? [{ code: "FX_SGD_IDR", value: usdIdr / data.rates.SGD }] : []),
        ];
        for (const m of fxMappings) {
          await upsertValidatedObservations(m.code, [
            {
              observationDate: obsDate,
              value: m.value,
              sourceAttribution: "ECB / Frankfurter Live FX API",
            },
          ]);
        }
      }
      logs.push(`LOAD & VERIFY FRANKFURTER_ECB selesai: +${ingested} / ~${updated}`);
    } else if (sourceCode === "WORLD_BANK") {
      const targets = [
        { code: "IDN_CPI_YOY", country: "IDN", wbIndicator: "FP.CPI.TOTL.ZG" },
        { code: "IDN_GDP_YOY", country: "IDN", wbIndicator: "NY.GDP.MKTP.KD.ZG" },
        { code: "CHN_GDP_YOY", country: "CHN", wbIndicator: "NY.GDP.MKTP.KD.ZG" },
      ];

      for (const t of targets) {
        const url = `https://api.worldbank.org/v2/country/${t.country}/indicator/${t.wbIndicator}?format=json&per_page=5`;
        const { response: resp, retriesUsed } = await fetchWithRetry(url);
        retryCount += retriesUsed;
        if (!resp.ok) continue;
        const json = (await resp.json()) as [unknown, Array<{ date: string; value: number | null }>];
        const rows = Array.isArray(json) && Array.isArray(json[1]) ? json[1] : [];
        const cleanRows = rows
          .filter((r) => r.value !== null && Boolean(r.date))
          .map((r) => ({
            observationDate: `${r.date}-12-01`,
            value: Number(r.value),
            sourceAttribution: `World Bank API v2 (${t.wbIndicator})`,
          }));
        if (cleanRows.length > 0) {
          await upsertValidatedObservations(t.code, cleanRows);
        }
      }
      logs.push(`LOAD & VERIFY WORLD_BANK selesai: +${ingested} / ~${updated}`);
    } else if (sourceCode === "FRED_US") {
      if (!process.env.FRED_API_KEY) {
        finalProviderStatus = "auth_required";
        logs.push("FRED_US membutuhkan FRED_API_KEY di environment server; gunakan unggahan CSV/XLSX.");
        details.push(
          "Authentication Required: FRED_API_KEY belum dikonfigurasi di server. Gunakan import CSV/XLSX atau tambahkan FRED_API_KEY."
        );
      } else {
        const fredTargets = [
          { code: "USA_FED_RATE", seriesId: "FEDFUNDS" },
          { code: "USA_UST_10Y", seriesId: "DGS10" },
        ];
        for (const ft of fredTargets) {
          const url = `https://api.stlouisfed.org/fred/series/observations?series_id=${ft.seriesId}&api_key=${encodeURIComponent(
            process.env.FRED_API_KEY
          )}&file_type=json&sort_order=desc&limit=3`;
          const { response: resp, retriesUsed } = await fetchWithRetry(url);
          retryCount += retriesUsed;
          if (!resp.ok) continue;
          const json = (await resp.json()) as {
            observations?: Array<{ date: string; value: string }>;
          };
          const validFredRows = (json.observations ?? [])
            .map((o) => ({
              observationDate: o.date,
              value: Number(o.value),
              sourceAttribution: `FRED Official API (${ft.seriesId})`,
            }))
            .filter((o) => Number.isFinite(o.value));
          if (validFredRows.length > 0) {
            await upsertValidatedObservations(ft.code, validFredRows);
          }
        }
      }
    } else {
      // Official national/institutional portals without direct open public unauthenticated JSON API
      finalProviderStatus = sourceRec?.providerType === "market_feed" ? "not_configured" : "auth_required";
      logs.push(
        `Provider ${sourceCode} ditandai '${finalProviderStatus}' (tidak ada respon palsu; gunakan CSV/XLSX resmi atau konfigurasi credential provider).`
      );
      details.push(
        `Status provider ${sourceCode}: ${finalProviderStatus}. Endpoint publik tanpa autentikasi tidak tersedia; gunakan CSV/XLSX ingestion tervalidasi atau konfigurasi API key resmi.`
      );
    }

    await db
      .update(economicSources)
      .set({
        lastSyncedAt: finalProviderStatus === "connected" ? new Date() : sourceRec?.lastSyncedAt,
        providerStatus: finalProviderStatus,
        lastErrorMessage: null,
      })
      .where(eq(economicSources.code, sourceCode));

    await db.insert(economicSyncLogs).values({
      sourceCode,
      status: finalProviderStatus === "connected" ? "success" : "partial",
      recordsIngested: ingested,
      recordsUpdated: updated,
      startedAt,
      completedAt: new Date(),
    });

    const [job] = await db
      .insert(economicDataIngestionJobs)
      .values({
        sourceCode,
        jobType: "api_sync",
        status: finalProviderStatus === "connected" ? "completed" : "partial",
        recordsFetched: fetched,
        recordsInserted: ingested,
        recordsUpdated: updated,
        recordsRejected: rejected,
        errorCount: 0,
        retryCount,
        executionLogs: logs,
        triggeredByUid,
        startedAt,
        completedAt: new Date(),
      })
      .returning();

    return {
      jobId: job.id,
      sourceCode,
      status: finalProviderStatus === "connected" ? "success" : "partial",
      providerStatus: finalProviderStatus,
      recordsIngested: ingested,
      recordsUpdated: updated,
      recordsRejected: rejected,
      retryCount,
      details,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unknown connector error";
    const errStatus: SyncResult["providerStatus"] =
      msg.includes("429") ? "rate_limited" : "error";

    await db
      .update(economicSources)
      .set({ providerStatus: errStatus, lastErrorMessage: msg })
      .where(eq(economicSources.code, sourceCode));

    await db.insert(economicSyncLogs).values({
      sourceCode,
      status: "failed",
      recordsIngested: ingested,
      recordsUpdated: updated,
      errorMessage: msg,
      startedAt,
      completedAt: new Date(),
    });

    const [job] = await db
      .insert(economicDataIngestionJobs)
      .values({
        sourceCode,
        jobType: "api_sync",
        status: "failed",
        recordsFetched: fetched,
        recordsInserted: ingested,
        recordsUpdated: updated,
        recordsRejected: rejected,
        errorCount: 1,
        retryCount,
        executionLogs: [...logs, `ERROR: ${msg}`],
        triggeredByUid,
        startedAt,
        completedAt: new Date(),
      })
      .returning();

    return {
      jobId: job.id,
      sourceCode,
      status: "failed",
      providerStatus: errStatus,
      recordsIngested: ingested,
      recordsUpdated: updated,
      recordsRejected: rejected,
      retryCount,
      details,
      errorMessage: msg,
    };
  }
}
