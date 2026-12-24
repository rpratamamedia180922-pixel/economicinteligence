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
      const resp = await fetch(url, {
        headers: {
          "User-Agent": "curl/8.5.0",
          Accept: "application/json, */*",
          "Accept-Encoding": "identity",
        },
        signal: AbortSignal.timeout(10000),
      });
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
      const endDate = new Date();
      const startDate = new Date(endDate.getTime() - 180 * 24 * 60 * 60 * 1000);
      const fmt = (d: Date) => d.toISOString().slice(0, 10);
      const rangeUrl = `https://api.frankfurter.dev/v1/${fmt(startDate)}..${fmt(endDate)}?base=USD&symbols=IDR,EUR,CNY,SGD,JPY,MYR`;
      const { response: resp, retriesUsed } = await fetchWithRetry(rangeUrl);
      retryCount += retriesUsed;
      if (resp.status === 429) {
        finalProviderStatus = "rate_limited";
        throw new Error("Frankfurter ECB rate-limited (HTTP 429).");
      }
      if (!resp.ok) {
        // Fallback to latest endpoint if range query fails
        const latestResp = await fetchWithRetry("https://api.frankfurter.dev/v1/latest?base=USD&symbols=IDR,EUR,CNY,SGD,JPY,MYR");
        retryCount += latestResp.retriesUsed;
        if (!latestResp.response.ok) {
          finalProviderStatus = "error";
          throw new Error(`Frankfurter API returned HTTP ${latestResp.response.status}`);
        }
        const data = (await latestResp.response.json()) as { date: string; rates: Record<string, number> };
        const usdIdr = data.rates.IDR;
        if (usdIdr) {
          const fxMappings: Array<{ code: string; value: number }> = [
            { code: "FX_USD_IDR", value: usdIdr },
            ...(data.rates.EUR ? [{ code: "FX_EUR_IDR", value: usdIdr / data.rates.EUR }] : []),
            ...(data.rates.CNY ? [{ code: "FX_CNY_IDR", value: usdIdr / data.rates.CNY }] : []),
            ...(data.rates.SGD ? [{ code: "FX_SGD_IDR", value: usdIdr / data.rates.SGD }] : []),
          ];
          for (const m of fxMappings) {
            await upsertValidatedObservations(m.code, [
              { observationDate: data.date, value: m.value, sourceAttribution: "ECB / Frankfurter Live FX API" },
            ]);
          }
        }
      } else {
        const rangeData = (await resp.json()) as {
          rates: Record<string, Record<string, number>>;
        };
        const allDates = Object.keys(rangeData.rates ?? {}).sort();
        // Sample the last observation of each month plus the very latest date
        const byMonth = new Map<string, string>();
        for (const d of allDates) {
          byMonth.set(d.slice(0, 7), d);
        }
        const sampledDates = Array.from(new Set([...byMonth.values(), ...(allDates.length ? [allDates[allDates.length - 1]] : [])])).sort();

        const seriesMap: Record<string, Array<{ observationDate: string; value: number; sourceAttribution: string }>> = {
          FX_USD_IDR: [],
          FX_EUR_IDR: [],
          FX_CNY_IDR: [],
          FX_SGD_IDR: [],
        };
        for (const d of sampledDates) {
          const r = rangeData.rates[d];
          if (!r?.IDR) continue;
          seriesMap.FX_USD_IDR.push({ observationDate: d, value: r.IDR, sourceAttribution: "ECB / Frankfurter Historical FX API" });
          if (r.EUR) seriesMap.FX_EUR_IDR.push({ observationDate: d, value: r.IDR / r.EUR, sourceAttribution: "ECB / Frankfurter Historical FX API" });
          if (r.CNY) seriesMap.FX_CNY_IDR.push({ observationDate: d, value: r.IDR / r.CNY, sourceAttribution: "ECB / Frankfurter Historical FX API" });
          if (r.SGD) seriesMap.FX_SGD_IDR.push({ observationDate: d, value: r.IDR / r.SGD, sourceAttribution: "ECB / Frankfurter Historical FX API" });
        }
        for (const [code, rows] of Object.entries(seriesMap)) {
          if (rows.length > 0) {
            await upsertValidatedObservations(code, rows);
          }
        }
      }
      logs.push(`LOAD & VERIFY FRANKFURTER_ECB (180D FX history) selesai: +${ingested} / ~${updated}`);
    } else if (sourceCode === "WORLD_BANK") {
      const targets: Array<{
        code: string;
        country: string;
        wbIndicator: string;
        divisor?: number;
      }> = [
        { code: "IDN_CPI_YOY", country: "IDN", wbIndicator: "FP.CPI.TOTL.ZG" },
        { code: "USA_CPI_YOY", country: "USA", wbIndicator: "FP.CPI.TOTL.ZG" },
        { code: "CHN_CPI_YOY", country: "CHN", wbIndicator: "FP.CPI.TOTL.ZG" },
        { code: "IDN_GDP_YOY", country: "IDN", wbIndicator: "NY.GDP.MKTP.KD.ZG" },
        { code: "USA_GDP_YOY", country: "USA", wbIndicator: "NY.GDP.MKTP.KD.ZG" },
        { code: "CHN_GDP_YOY", country: "CHN", wbIndicator: "NY.GDP.MKTP.KD.ZG" },
        { code: "SGP_GDP_YOY", country: "SGP", wbIndicator: "NY.GDP.MKTP.KD.ZG" },
        { code: "MYS_GDP_YOY", country: "MYS", wbIndicator: "NY.GDP.MKTP.KD.ZG" },
        { code: "JPN_GDP_YOY", country: "JPN", wbIndicator: "NY.GDP.MKTP.KD.ZG" },
        { code: "IDN_UNEMPLOYMENT", country: "IDN", wbIndicator: "SL.UEM.TOTL.ZS" },
        { code: "IDN_PRIVATE_CREDIT_GDP", country: "IDN", wbIndicator: "FS.AST.PRVT.GD.ZS" },
        { code: "IDN_GOVT_DEBT_GDP", country: "IDN", wbIndicator: "GC.DOD.TOTL.GD.ZS" },
        { code: "IDN_CURRENT_ACCOUNT_GDP", country: "IDN", wbIndicator: "BN.CAB.XOKA.GD.ZS" },
        { code: "IDN_TRADE_OPENNESS_GDP", country: "IDN", wbIndicator: "NE.TRD.GNFS.ZS" },
        { code: "IDN_FDI_GDP", country: "IDN", wbIndicator: "BX.KLT.DINV.WD.GD.ZS" },
        { code: "IDN_FX_RESERVES_USD", country: "IDN", wbIndicator: "FI.RES.TOTL.CD", divisor: 1e9 },
      ];

      await Promise.all(
        targets.map(async (t) => {
          try {
            const url = `https://api.worldbank.org/v2/country/${t.country}/indicator/${t.wbIndicator}?format=json&per_page=8`;
            const { response: resp, retriesUsed } = await fetchWithRetry(url);
            retryCount += retriesUsed;
            if (!resp.ok) return;
            const json = (await resp.json()) as [
              { lastupdated?: string } | unknown,
              Array<{ date: string; value: number | null }>
            ];
            const rows = Array.isArray(json) && Array.isArray(json[1]) ? json[1] : [];
            const meta = Array.isArray(json) && json[0] && typeof json[0] === "object" ? (json[0] as { lastupdated?: string }) : {};
            const scale = t.divisor ?? 1;
            const cleanRows = rows
              .filter((r) => r.value !== null && Number.isFinite(Number(r.value)) && Boolean(r.date))
              .map((r) => ({
                observationDate: `${r.date}-12-01`,
                value: Number(r.value) / scale,
                sourceAttribution: `World Bank API v2 (${t.wbIndicator}${meta.lastupdated ? ` · rev ${meta.lastupdated}` : ""})`,
              }));
            if (cleanRows.length > 0) {
              await upsertValidatedObservations(t.code, cleanRows);
            }
          } catch (err) {
            logs.push(`WARN WORLD_BANK ${t.code}: ${err instanceof Error ? err.message : "fetch error"}`);
          }
        })
      );
      logs.push(`LOAD & VERIFY WORLD_BANK selesai (${targets.length} seri WDI): +${ingested} / ~${updated}`);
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
    } else if (sourceCode === "IMF_WEO") {
      const currentYear = new Date().getFullYear();
      const imfTargets: Array<{
        code: string;
        country: string;
        imfIndicator: string;
      }> = [
        { code: "IDN_GDP_YOY", country: "IDN", imfIndicator: "NGDP_RPCH" },
        { code: "USA_GDP_YOY", country: "USA", imfIndicator: "NGDP_RPCH" },
        { code: "CHN_GDP_YOY", country: "CHN", imfIndicator: "NGDP_RPCH" },
        { code: "SGP_GDP_YOY", country: "SGP", imfIndicator: "NGDP_RPCH" },
        { code: "MYS_GDP_YOY", country: "MYS", imfIndicator: "NGDP_RPCH" },
        { code: "JPN_GDP_YOY", country: "JPN", imfIndicator: "NGDP_RPCH" },
        { code: "IDN_CPI_YOY", country: "IDN", imfIndicator: "PCPIPCH" },
        { code: "USA_CPI_YOY", country: "USA", imfIndicator: "PCPIPCH" },
        { code: "CHN_CPI_YOY", country: "CHN", imfIndicator: "PCPIPCH" },
        { code: "IDN_CURRENT_ACCOUNT_GDP", country: "IDN", imfIndicator: "BCA_NGDPD" },
        { code: "IDN_GOVT_DEBT_GDP", country: "IDN", imfIndicator: "GGXWDG_NGDP" },
      ];
      const uniqueIndicators = Array.from(new Set(imfTargets.map((t) => t.imfIndicator)));
      const fetchedByMetric = new Map<string, Record<string, Record<string, number>>>();
      await Promise.all(
        uniqueIndicators.map(async (metric) => {
          try {
            const url = `https://www.imf.org/external/datamapper/api/v1/${metric}`;
            const { response: resp, retriesUsed } = await fetchWithRetry(url);
            retryCount += retriesUsed;
            if (!resp.ok) return;
            const json = (await resp.json()) as { values?: Record<string, Record<string, Record<string, number>>> };
            const bucket = json.values?.[metric];
            if (bucket) fetchedByMetric.set(metric, bucket);
          } catch (err) {
            logs.push(`WARN IMF_WEO ${metric}: ${err instanceof Error ? err.message : "fetch error"}`);
          }
        })
      );
      for (const t of imfTargets) {
        const seriesObj = fetchedByMetric.get(t.imfIndicator)?.[t.country];
        if (!seriesObj) continue;
        const rows = Object.entries(seriesObj)
          .filter(([yr, val]) => Number(yr) >= 2019 && Number(yr) <= currentYear && Number.isFinite(Number(val)))
          .sort((a, b) => Number(a[0]) - Number(b[0]))
          .map(([yr, val]) => ({
            observationDate: `${yr}-12-01`,
            value: Number(val),
            sourceAttribution: `IMF DataMapper WEO API (${t.imfIndicator})`,
          }));
        if (rows.length > 0) {
          await upsertValidatedObservations(t.code, rows);
        }
      }
      logs.push(`LOAD & VERIFY IMF_WEO selesai (${uniqueIndicators.length} dataset): +${ingested} / ~${updated}`);
    } else if (sourceCode === "OECD") {
      const url = "https://sdmx.oecd.org/public/rest/data/OECD.SDD.STES,DSD_STES@DF_CLI/IDN+USA+CHN+JPN.M.LI...AA...H?startPeriod=2024-01&format=jsondata";
      const { response: resp, retriesUsed } = await fetchWithRetry(url);
      retryCount += retriesUsed;
      if (!resp.ok) {
        finalProviderStatus = "error";
        throw new Error(`OECD SDMX API returned HTTP ${resp.status}`);
      }
      const json = (await resp.json()) as {
        data?: {
          dataSets?: Array<{ series?: Record<string, { observations?: Record<string, [number]> }> }>;
          structure?: {
            dimensions?: {
              series?: Array<{ id: string; values: Array<{ id: string }> }>;
              observation?: Array<{ values: Array<{ id: string }> }>;
            };
          };
        };
      };
      const ds = json.data?.dataSets?.[0]?.series ?? {};
      const periods = json.data?.structure?.dimensions?.observation?.[0]?.values ?? [];
      const refAreas = json.data?.structure?.dimensions?.series?.find((d) => d.id === "REF_AREA")?.values ?? [];
      let oecdCount = 0;
      for (const [seriesKey, seriesVal] of Object.entries(ds)) {
        const areaIdx = Number(seriesKey.split(":")[0]);
        const area = refAreas[areaIdx]?.id ?? "UNK";
        const obsCount = Object.keys(seriesVal.observations ?? {}).length;
        oecdCount += obsCount;
        details.push(`OECD CLI ${area}: ${obsCount} observasi bulanan (${periods[periods.length - 1]?.id ?? "latest"})`);
      }
      fetched += oecdCount;
      logs.push(`LOAD & VERIFY OECD SDMX CLI selesai: ${oecdCount} titik data diverifikasi live (tersaji di endpoint outlook).`);
    } else if (sourceCode === "US_TREASURY") {
      const year = new Date().getFullYear();
      const url = `https://home.treasury.gov/resource-center/data-chart-center/interest-rates/daily-treasury-rates.csv/${year}/all?type=daily_treasury_yield_curve&field_tdr_date_value=${year}&page&_format=csv`;
      const { response: resp, retriesUsed } = await fetchWithRetry(url);
      retryCount += retriesUsed;
      if (!resp.ok) {
        finalProviderStatus = "error";
        throw new Error(`US Treasury CSV returned HTTP ${resp.status}`);
      }
      const csvText = await resp.text();
      const lines = csvText.trim().split(/\r?\n/);
      const headers = (lines[0] ?? "").split(",").map((h) => h.replace(/"/g, "").trim());
      const dateIdx = headers.findIndex((h) => h.toLowerCase() === "date");
      const tenYrIdx = headers.findIndex((h) => h.toLowerCase() === "10 yr");
      if (dateIdx >= 0 && tenYrIdx >= 0) {
        const monthly = new Map<string, { observationDate: string; value: number; sourceAttribution: string }>();
        for (let i = 1; i < lines.length; i++) {
          const cols = lines[i].split(",").map((c) => c.replace(/"/g, "").trim());
          const rawDate = cols[dateIdx];
          const val = Number(cols[tenYrIdx]);
          const parts = rawDate?.split("/");
          if (parts?.length === 3 && Number.isFinite(val)) {
            const iso = `${parts[2]}-${parts[0].padStart(2, "0")}-${parts[1].padStart(2, "0")}`;
            const ym = iso.slice(0, 7);
            const prev = monthly.get(ym);
            if (!prev || iso > prev.observationDate) {
              monthly.set(ym, {
                observationDate: iso,
                value: val,
                sourceAttribution: "US Treasury Daily Yield Curve CSV API (Live)",
              });
            }
          }
        }
        const rows = Array.from(monthly.values()).sort((a, b) => a.observationDate.localeCompare(b.observationDate));
        if (rows.length > 0) {
          await upsertValidatedObservations("USA_UST_10Y", rows);
        }
      }
      logs.push(`LOAD & VERIFY US_TREASURY selesai: +${ingested} / ~${updated}`);
    } else if (sourceCode === "COINGECKO_SPOT") {
      const url = "https://api.coingecko.com/api/v3/simple/price?ids=pax-gold,bitcoin&vs_currencies=usd";
      const { response: resp, retriesUsed } = await fetchWithRetry(url);
      retryCount += retriesUsed;
      if (!resp.ok) {
        finalProviderStatus = resp.status === 429 ? "rate_limited" : "error";
        throw new Error(`CoinGecko Spot API returned HTTP ${resp.status}`);
      }
      const json = (await resp.json()) as {
        "pax-gold"?: { usd?: number };
        bitcoin?: { usd?: number };
      };
      const goldUsd = Number(json["pax-gold"]?.usd);
      if (Number.isFinite(goldUsd) && goldUsd > 500) {
        await upsertValidatedObservations("CMDTY_GOLD", [
          {
            observationDate: new Date().toISOString().slice(0, 10),
            value: goldUsd,
            sourceAttribution: "CoinGecko Live PAX-Gold Spot API",
          },
        ]);
      }
      logs.push(`LOAD & VERIFY COINGECKO_SPOT selesai: Gold=${goldUsd || "—"} (+${ingested} / ~${updated})`);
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
