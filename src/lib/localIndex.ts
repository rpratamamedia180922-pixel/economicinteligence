import Dexie, { Table } from "dexie";

export interface LocalIndicatorRecord {
  code: string;
  id: string;
  name: string;
  nameEn: string;
  category: string;
  countryCode: string;
  region: string;
  unit: string;
  frequency: string;
  sourceCode: string;
  latestValue: number | null;
  latestDate: string | null;
  updatedAt: string;
}

export interface LocalObservationRecord {
  id: string;
  indicatorId: string;
  observationDate: string;
  value: number;
  consensusValue: number | null;
  sourceAttribution: string;
  updatedAt: string;
}

export interface OfflineMutationItem {
  id?: number;
  endpoint: string;
  method: "POST" | "PUT" | "PATCH";
  bodyJson: string;
  createdAt: string;
  retryCount: number;
  lastError?: string;
}

export interface SyncMetaRecord {
  key: string;
  value: string;
}

class MacroIntelligenceLocalDB extends Dexie {
  indicators!: Table<LocalIndicatorRecord, string>;
  observations!: Table<LocalObservationRecord, string>;
  offlineQueue!: Table<OfflineMutationItem, number>;
  syncMeta!: Table<SyncMetaRecord, string>;

  constructor() {
    super("MacroIntelligenceOS_LocalDB");
    this.version(1).stores({
      indicators: "code, id, category, countryCode, sourceCode, name",
      observations: "id, [indicatorId+observationDate], indicatorId, observationDate, updatedAt",
      offlineQueue: "++id, endpoint, createdAt, retryCount",
      syncMeta: "key",
    });
  }
}

export const localDb = new MacroIntelligenceLocalDB();

export async function getSyncCursor(): Promise<string | null> {
  const row = await localDb.syncMeta.get("last_cursor");
  return row?.value ?? null;
}

export async function setSyncCursor(cursor: string): Promise<void> {
  await localDb.syncMeta.put({ key: "last_cursor", value: cursor });
  await localDb.syncMeta.put({ key: "last_synced_at", value: new Date().toISOString() });
}

export async function syncIncrementalFromServer(token: string): Promise<{
  syncedIndicators: number;
  syncedObservations: number;
  cursor: string;
}> {
  const since = await getSyncCursor();
  const qs = since ? `?since=${encodeURIComponent(since)}` : "";
  const resp = await fetch(`/api/v1/sync/incremental${qs}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!resp.ok) {
    throw new Error(`Sync failed with HTTP ${resp.status}`);
  }
  const data = (await resp.json()) as {
    cursor: string;
    indicators: Array<LocalIndicatorRecord>;
    observations: Array<LocalObservationRecord>;
  };

  await localDb.transaction("rw", localDb.indicators, localDb.observations, localDb.syncMeta, async () => {
    if (data.indicators?.length) {
      await localDb.indicators.bulkPut(data.indicators);
    }
    if (data.observations?.length) {
      await localDb.observations.bulkPut(data.observations);
    }
    await localDb.syncMeta.put({ key: "last_cursor", value: data.cursor });
    await localDb.syncMeta.put({ key: "last_synced_at", value: new Date().toISOString() });
  });

  return {
    syncedIndicators: data.indicators?.length ?? 0,
    syncedObservations: data.observations?.length ?? 0,
    cursor: data.cursor,
  };
}

export async function enqueueOfflineMutation(
  endpoint: string,
  method: "POST" | "PUT" | "PATCH",
  body: unknown
): Promise<void> {
  await localDb.offlineQueue.add({
    endpoint,
    method,
    bodyJson: JSON.stringify(body),
    createdAt: new Date().toISOString(),
    retryCount: 0,
  });
}

export async function getPendingQueueCount(): Promise<number> {
  return localDb.offlineQueue.count();
}

export async function flushOfflineQueue(token: string): Promise<{ processed: number; failed: number }> {
  const items = await localDb.offlineQueue.toArray();
  let processed = 0;
  let failed = 0;

  for (const item of items) {
    try {
      const resp = await fetch(item.endpoint, {
        method: item.method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: item.bodyJson,
      });
      if (resp.ok && item.id !== undefined) {
        await localDb.offlineQueue.delete(item.id);
        processed++;
      } else if (item.id !== undefined) {
        await localDb.offlineQueue.update(item.id, {
          retryCount: item.retryCount + 1,
          lastError: `HTTP ${resp.status}`,
        });
        failed++;
      }
    } catch (err) {
      if (item.id !== undefined) {
        await localDb.offlineQueue.update(item.id, {
          retryCount: item.retryCount + 1,
          lastError: err instanceof Error ? err.message : "Network error",
        });
      }
      failed++;
    }
  }
  return { processed, failed };
}

export async function queryLocalIndicators(filter?: {
  search?: string;
  category?: string;
  countryCode?: string;
}) {
  const all = await localDb.indicators.toArray();
  return all.filter((item) => {
    if (filter?.category && filter.category !== "ALL" && item.category !== filter.category) return false;
    if (filter?.countryCode && filter.countryCode !== "ALL" && item.countryCode !== filter.countryCode) return false;
    if (filter?.search) {
      const q = filter.search.toLowerCase();
      return (
        item.code.toLowerCase().includes(q) ||
        item.name.toLowerCase().includes(q) ||
        item.nameEn.toLowerCase().includes(q)
      );
    }
    return true;
  });
}
