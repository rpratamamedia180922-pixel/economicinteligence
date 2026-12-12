import { useAppStore } from "../store/useAppStore";
import { enqueueOfflineMutation, getPendingQueueCount } from "./localIndex";

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
  queueIfOffline = false
): Promise<T> {
  const { idToken, setSyncMeta } = useAppStore.getState();
  const method = (options.method ?? "GET").toUpperCase();
  if (typeof navigator !== "undefined" && !navigator.onLine && queueIfOffline && (method === "POST" || method === "PUT" || method === "PATCH")) {
    await enqueueOfflineMutation(
      path,
      method as "POST" | "PUT" | "PATCH",
      options.body ? JSON.parse(String(options.body)) : {}
    );
    const pendingCount = await getPendingQueueCount();
    setSyncMeta({ status: "offline", pendingCount });
    throw new Error("Perangkat sedang offline. Perubahan disimpan ke antrean sinkronisasi lokal (IndexedDB).");
  }

  const headers = new Headers(options.headers);
  if (idToken) {
    headers.set("Authorization", `Bearer ${idToken}`);
    headers.set("X-Pin-Session", idToken);
  }
  if (options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const resp = await fetch(path, { credentials: "same-origin", ...options, headers });
  const contentType = resp.headers.get("content-type") ?? "";
  const data = contentType.includes("application/json") ? await resp.json() : await resp.text();

  if (!resp.ok) {
    if (
      resp.status === 401 &&
      typeof data === "object" &&
      data &&
      "code" in data &&
      (data as { code: unknown }).code === "PIN_REQUIRED"
    ) {
      useAppStore.getState().lockWorkspace();
    }
    const msg = typeof data === "object" && data && "error" in data ? String((data as { error: unknown }).error) : `HTTP ${resp.status}`;
    throw new Error(msg);
  }
  return data as T;
}
