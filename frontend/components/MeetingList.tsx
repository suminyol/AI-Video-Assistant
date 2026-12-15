"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Trash2, MonitorPlay, FileAudio } from "lucide-react";
import { api } from "@/lib/api";
import { formatDuration, sourceLabel, timeAgo } from "@/lib/format";
import type { MeetingSummary, Status } from "@/lib/types";
import { Waveform } from "./Waveform";

export function StatusBadge({ status }: { status: Status }) {
  const map: Record<Status, { label: string; cls: string; dot: string }> = {
    queued: { label: "Queued", cls: "text-muted", dot: "bg-muted" },
    processing: { label: "Processing", cls: "text-rec", dot: "bg-rec rec-dot" },
    ready: { label: "Ready", cls: "text-ok", dot: "bg-ok" },
    failed: { label: "Failed", cls: "text-rec", dot: "bg-rec" },
  };
  const s = map[status];
  return (
    <span className={`inline-flex items-center gap-1.5 text-[13px] ${s.cls}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />
      {s.label}
    </span>
  );
}

export function MeetingList() {
  const [items, setItems] = useState<MeetingSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    api
      .list()
      .then((data) => {
        setItems(data);
        setError(null);
      })
      .catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Keep polling while anything is still running.
  const active = items?.some((m) => m.status === "queued" || m.status === "processing");
  useEffect(() => {
    if (!active) return;
    const t = setInterval(load, 3000);
    return () => clearInterval(t);
  }, [active, load]);

  async function remove(m: MeetingSummary) {
    if (!confirm(`Delete "${m.title ?? sourceLabel(m.source, m.source_type)}"? This removes its notes and chat history.`)) return;
    try {
      await api.remove(m.id);
      setItems((prev) => prev?.filter((x) => x.id !== m.id) ?? null);
    } catch (e) {
      alert((e as Error).message);
    }
  }

  return (
    <section aria-labelledby="meetings-heading" className="mt-16">
      <div className="mb-4 flex items-baseline justify-between border-b border-line pb-3">
        <h2 id="meetings-heading" className="font-display text-xl font-semibold tracking-[-0.01em]">
          Your meetings
        </h2>
        {items && items.length > 0 && <span className="tabular text-sm text-faint">{items.length}</span>}
      </div>

      {error && !items && (
        <p className="rounded-xl border border-line bg-panel px-5 py-4 text-muted">
          {error} Start it from your project folder with{" "}
          <code className="rounded bg-raised px-1.5 py-0.5 text-paper">uvicorn api:app --port 8000</code>
        </p>
      )}

      {!items && !error && (
        <ul className="space-y-2" aria-hidden>
          {[0, 1, 2].map((i) => (
            <li key={i} className="h-[72px] animate-pulse rounded-xl bg-panel/60" />
          ))}
        </ul>
      )}

      {items && items.length === 0 && (
        <p className="py-10 text-muted">
          Nothing here yet. Paste a link above and your first meeting will show up here while it processes.
        </p>
      )}

      {items && items.length > 0 && (
        <ul className="divide-y divide-line/60">
          {items.map((m) => (
            <li key={m.id} className="group relative">
              <Link
                href={`/meetings/${m.id}`}
                className="grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-1 rounded-lg px-2 py-4 hover:bg-panel/60 sm:grid-cols-[120px_1fr_auto_auto] sm:px-3"
              >
                <Waveform
                  seed={m.id}
                  bars={28}
                  height={28}
                  progress={m.status === "ready" ? 1 : m.progress}
                  className="hidden sm:flex"
                />
                <div className="min-w-0">
                  <p className={`truncate font-medium ${m.title ? "text-paper" : "text-muted"}`}>
                    {m.title ?? (m.status === "failed" ? "Couldn't process this one" : "Working on it…")}
                  </p>
                  <p className="flex min-w-0 items-center gap-1.5 text-sm text-faint">
                    {m.source_type === "youtube" ? <MonitorPlay size={14} className="shrink-0" /> : <FileAudio size={14} className="shrink-0" />}
                    <span className="truncate">{sourceLabel(m.source, m.source_type)}</span>
                  </p>
                </div>
                <div className="hidden text-right text-sm text-muted sm:block">
                  <p className="tabular">{formatDuration(m.duration_seconds) ?? "–"}</p>
                  <p className="capitalize text-faint">{m.language}</p>
                </div>
                <div className="w-28 text-right">
                  <StatusBadge status={m.status} />
                  <p className="text-sm text-faint">{timeAgo(m.created_at)}</p>
                </div>
              </Link>
              {(m.status === "ready" || m.status === "failed") && (
                <button
                  onClick={() => remove(m)}
                  className="absolute top-1/2 -right-10 hidden -translate-y-1/2 rounded-md p-2 text-faint opacity-0 transition-opacity group-hover:opacity-100 hover:text-rec focus-visible:opacity-100 lg:block"
                  aria-label={`Delete ${m.title ?? "meeting"}`}
                >
                  <Trash2 size={16} />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
