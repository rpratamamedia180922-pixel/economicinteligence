import { useEffect, useMemo, useState } from "react";
import { ExternalLink, Radio, RefreshCw } from "lucide-react";
import { ErrorState, LoadingSkeleton } from "./UiPrimitives";
import { apiFetch } from "../lib/apiClient";

interface RssItem {
  id: string;
  bankCode: "FED" | "ECB" | "BOJ" | "BIS";
  bankName: string;
  country: string;
  title: string;
  link: string;
  publishedAt: string;
  summary: string;
}

interface RssPayload {
  fetchedAt: string;
  cached: boolean;
  sourcesStatus: Array<{ bankCode: string; ok: boolean; count: number }>;
  items: RssItem[];
}

export function CentralBankRssPanel() {
  const [data, setData] = useState<RssPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [bankFilter, setBankFilter] = useState<"ALL" | "FED" | "ECB" | "BOJ" | "BIS">("ALL");

  const loadFeed = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await apiFetch<RssPayload>("/api/v1/macro-os/central-bank-rss");
      setData(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal memuat feed RSS bank sentral resmi.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadFeed();
  }, []);

  const filteredItems = useMemo(() => {
    if (!data?.items) return [];
    if (bankFilter === "ALL") return data.items;
    return data.items.filter((i) => i.bankCode === bankFilter);
  }, [data, bankFilter]);

  if (loading && !data) return <LoadingSkeleton rows={4} />;

  return (
    <div className="glass-bento p-5 space-y-4">
      {errorMsg && <ErrorState message={errorMsg} onRetry={loadFeed} />}

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D6D1C7] pb-3">
        <div>
          <div className="flex items-center gap-2">
            <Radio className="h-4 w-4 text-[#E3120B]" />
            <h3 className="font-serif text-base font-bold text-[#121212]">
              Feed Pengumuman Resmi Bank Sentral Global (RSS Live)
            </h3>
          </div>
          <p className="mt-0.5 text-xs text-[#59554E]">
            Siaran pers kebijakan moneter &amp; pidato resmi langsung dari Federal Reserve, ECB, Bank of Japan, dan BIS.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded border border-[#D6D1C7] bg-[#F4F1EA] p-0.5 text-[11px]">
            {(["ALL", "FED", "ECB", "BOJ", "BIS"] as const).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setBankFilter(code)}
                className={`rounded px-2.5 py-1 font-semibold transition-colors ${
                  bankFilter === code ? "bg-white text-[#121212] shadow-sm" : "text-[#59554E]"
                }`}
              >
                {code === "ALL" ? "Semua" : code}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => void loadFeed()}
            className="inline-flex items-center gap-1 rounded border border-[#D6D1C7] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#121212] hover:border-[#006BA2]"
          >
            <RefreshCw className="h-3 w-3" /> Segarkan RSS
          </button>
        </div>
      </div>

      {/* Feed Items Grid */}
      {filteredItems.length === 0 ? (
        <p className="text-xs text-[#59554E]">Tidak ada rilis terbaru untuk filter bank sentral ini.</p>
      ) : (
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
          {filteredItems.slice(0, 12).map((item) => (
            <a
              key={item.id}
              href={item.link}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex flex-col justify-between rounded-lg border border-[#D6D1C7]/80 bg-white/75 p-3.5 transition-all hover:-translate-y-0.5 hover:border-[#006BA2] hover:bg-white hover:shadow-sm"
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-[10px]">
                  <span className="font-mono-tabular font-bold text-[#E3120B]">
                    {item.bankCode} · {item.country}
                  </span>
                  <span className="font-mono-tabular text-[#59554E]">
                    {item.publishedAt ? item.publishedAt.slice(0, 10) : "Terbaru"}
                  </span>
                </div>
                <div className="mt-1 flex items-start justify-between gap-2">
                  <h4 className="text-xs font-bold leading-snug text-[#121212] group-hover:text-[#006BA2]">
                    {item.title}
                  </h4>
                  <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[#59554E] group-hover:text-[#006BA2]" />
                </div>
                {item.summary && (
                  <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-[#59554E]">{item.summary}</p>
                )}
              </div>
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
