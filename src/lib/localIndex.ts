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

export interface TheoryScenarioRecord {
  id?: number;
  theoryId: string;
  theoryTitle: string;
  specId: string;
  modelName: string;
  scenarioName: string;
  variablesJson: string;
  primaryLabel: string;
  primaryValue: string;
  derivedMetricsJson: string;
  createdAt: string;
}

class MacroIntelligenceLocalDB extends Dexie {
  indicators!: Table<LocalIndicatorRecord, string>;
  observations!: Table<LocalObservationRecord, string>;
  offlineQueue!: Table<OfflineMutationItem, number>;
  syncMeta!: Table<SyncMetaRecord, string>;
  theoryScenarios!: Table<TheoryScenarioRecord, number>;

  constructor() {
    super("MacroIntelligenceOS_LocalDB");
    this.version(1).stores({
      indicators: "code, id, category, countryCode, sourceCode, name",
      observations: "id, [indicatorId+observationDate], indicatorId, observationDate, updatedAt",
      offlineQueue: "++id, endpoint, createdAt, retryCount",
      syncMeta: "key",
    });
    this.version(2).stores({
      indicators: "code, id, category, countryCode, sourceCode, name",
      observations: "id, [indicatorId+observationDate], indicatorId, observationDate, updatedAt",
      offlineQueue: "++id, endpoint, createdAt, retryCount",
      syncMeta: "key",
      theoryScenarios: "++id, theoryId, specId, createdAt",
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

export async function syncIncrementalFromServer(token?: string | null): Promise<{
  syncedIndicators: number;
  syncedObservations: number;
  cursor: string;
}> {
  const since = await getSyncCursor();
  const qs = since ? `?since=${encodeURIComponent(since)}` : "";
  const headers: Record<string, string> = {};
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const resp = await fetch(`/api/v1/sync/incremental${qs}`, { headers });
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

export async function flushOfflineQueue(token?: string | null): Promise<{ processed: number; failed: number }> {
  const items = await localDb.offlineQueue.toArray();
  let processed = 0;
  let failed = 0;

  for (const item of items) {
    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
      const resp = await fetch(item.endpoint, {
        method: item.method,
        headers,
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

const FALLBACK_SCENARIO_LS_KEY = "ei_theory_scenarios_fallback_v1";
let memoryFallbackScenarios: TheoryScenarioRecord[] = [];

function hasIndexedDb(): boolean {
  return typeof indexedDB !== "undefined";
}

function readFallbackScenarios(): TheoryScenarioRecord[] {
  if (typeof window === "undefined") return [...memoryFallbackScenarios];
  try {
    const raw = window.localStorage.getItem(FALLBACK_SCENARIO_LS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [...memoryFallbackScenarios];
  }
}

function writeFallbackScenarios(items: TheoryScenarioRecord[]): void {
  memoryFallbackScenarios = [...items];
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(FALLBACK_SCENARIO_LS_KEY, JSON.stringify(items));
  } catch {
    // ignore storage quota errors
  }
}

export async function saveTheoryScenario(
  record: Omit<TheoryScenarioRecord, "id">
): Promise<TheoryScenarioRecord> {
  if (hasIndexedDb()) {
    try {
      const id = await localDb.theoryScenarios.add(record);
      return { ...record, id };
    } catch {
      // fall through to fallback
    }
  }
  const existing = readFallbackScenarios();
  const nextId = existing.reduce((max, item) => Math.max(max, item.id ?? 0), 0) + 1;
  const saved: TheoryScenarioRecord = { ...record, id: nextId };
  writeFallbackScenarios([saved, ...existing]);
  return saved;
}

export async function listTheoryScenarios(
  specId?: string
): Promise<TheoryScenarioRecord[]> {
  if (hasIndexedDb()) {
    try {
      const rows = specId
        ? await localDb.theoryScenarios.where("specId").equals(specId).toArray()
        : await localDb.theoryScenarios.toArray();
      return rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    } catch {
      // fall through to fallback
    }
  }
  const all = readFallbackScenarios();
  const filtered = specId ? all.filter((r) => r.specId === specId) : all;
  return filtered.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function deleteTheoryScenario(id: number): Promise<void> {
  if (hasIndexedDb()) {
    try {
      await localDb.theoryScenarios.delete(id);
      return;
    } catch {
      // fall through
    }
  }
  const remaining = readFallbackScenarios().filter((r) => r.id !== id);
  writeFallbackScenarios(remaining);
}

export async function clearTheoryScenarios(specId?: string): Promise<void> {
  if (hasIndexedDb()) {
    try {
      if (specId) {
        await localDb.theoryScenarios.where("specId").equals(specId).delete();
      } else {
        await localDb.theoryScenarios.clear();
      }
      return;
    } catch {
      // fall through
    }
  }
  if (specId) {
    writeFallbackScenarios(readFallbackScenarios().filter((r) => r.specId !== specId));
  } else {
    writeFallbackScenarios([]);
  }
}
